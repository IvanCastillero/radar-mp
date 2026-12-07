import moment from "moment";
import {
  InvalidLinkError,
  MockStoreError,
  classifications,
  costAdjustments,
  costRatings,
  getDatasetMode,
  revealPendingProposals,
  getScenario,
  getSdlCode,
  getSearchLatencyMs,
  getVisitId,
  lastSearches,
  loadLocalAnswersOnce,
  readDataset,
  readDefaultCostAssumptions,
  searchedClients,
  simulateRequest,
  trackedEvents,
} from "api/mocks/radar-mp/mock-store.js";
import { apiClient } from "api/api-client.js";
import { ServiceError } from "api/service-error.js";
import { getVisitorTag, sendClarityEvent } from "api/services/clarity.js";
import { DatasetValidationError } from "api/mocks/radar-mp/validate-dataset.js";
import {
  ASSUMPTION_KEYS,
  CATEGORY_ASSUMPTION_KEYS,
  NOT_CALCULATED_CATEGORIES,
  RISK_CATEGORY_KEYS,
  calculateCost,
  normalizeAssumptions,
  validateAssumptions,
} from "helpers/radar-mp/calculate-cost.js";
import { pickServiceReading } from "views/radar-mp/helpers.js";

// Este es el único archivo que sabe que los datos son ficticios. En el MVP se
// reemplaza por llamadas a apiClient (ver radar-mp.endpoints.js).

const PRIORITY_ORDER = { high: 1, medium: 2, low: 3 };
const CLASSIFICATION_VALUES = ["pending", "toClient", "toSales", "incorrect", "noValue"];
const REASON_REQUIRED = ["incorrect", "noValue"];
const REASON_MIN = 5;
const REASON_MAX = 300;
const EVENT_RETRY_DELAY_MS = 2000;

// D-V35: quita caracteres de control y de formato (incluidos U+2028 y U+2029) salvo el salto de línea.
// Debe coincidir con la de prototipo/backend/src/radar-mp.validation.mjs para que un motivo que
// pasa en pantalla pase también en el backend.
const REASON_STRIP_PATTERN = /[\p{Cc}\p{Cf}\u2028\u2029]/gu;

// Limpia un motivo antes de medirlo y enviarlo: quita los caracteres no permitidos, normaliza a NFC y recorta.
function cleanReasonText(reason) {
  if (typeof reason !== "string") {
    return "";
  }
  return reason.replace(REASON_STRIP_PATTERN, (character) => (character === "\n" ? character : "")).normalize("NFC").trim();
}

// Texto de 300 caracteres o menos; cualquier otra cosa se guarda como null (D-V33).
const storedReason = (reason) => (typeof reason === "string" && reason.length <= REASON_MAX ? reason : null);

const MESSAGES = {
  load: "No se pudo cargar la información. Intente de nuevo en unos minutos.",
  clientNotFound: "El cliente no existe.",
  recommendationNotFound: "La recomendación no existe.",
  invalidLink: "El enlace no es válido.",
  invalidReason: "El motivo debe tener entre 5 y 300 caracteres.",
  invalidClassification: "La clasificación no es válida.",
  invalidDataset: "El archivo de propuestas no tiene el formato esperado.",
  search: "No se pudo completar la búsqueda. Intente de nuevo.",
  invalidAssumptions: "Los supuestos no son válidos.",
  noCategoryAdjust: "Esta propuesta no tiene categoría y no se puede ajustar.",
  noCategoryRate: "Esta propuesta no tiene categoría y no se puede calificar.",
  notApplicableAdjust: "Esta propuesta es una mejora y no tiene costo que ajustar.",
  notApplicableRate: "Esta propuesta es una mejora y no tiene costo que calificar.",
  invalidRating: "La calificación no es válida.",
  invalidCostReason: "El motivo debe tener entre 10 y 300 caracteres.",
  // Mismos textos que usan las vistas cuando el service no trae apiMessage.
  saveClassification: "No se pudo guardar la clasificación. Intente de nuevo.",
  saveCostRating: "No se pudo guardar la calificación. Intente de nuevo.",
  saveCostAdjustment: "No se pudieron guardar los ajustes. Intente de nuevo.",
};

const CSV_HEADER = "row_type,client,recommendation_id,position,priority,classification,reason,classified,total,correct_percentage,to_client,to_sales";

export { ServiceError };

function toServiceError(functionName, error, fallbackMessage) {
  if (error instanceof ServiceError) {
    return error;
  }
  if (error instanceof InvalidLinkError) {
    return new ServiceError(functionName, 404, MESSAGES.invalidLink);
  }
  if (error instanceof DatasetValidationError) {
    return new ServiceError(functionName, 500, MESSAGES.invalidDataset, error.details);
  }
  const status = error instanceof MockStoreError ? error.status : 500;
  return new ServiceError(functionName, status, fallbackMessage);
}

// options.latencyMs reemplaza la latencia general; options.errorMessage, el texto del error 500.
async function runOperation(functionName, { isRead, latencyMs, errorMessage = MESSAGES.load }, work) {
  try {
    await simulateRequest({ isRead, latencyMs });
    // await: si work es asíncrona, su rechazo debe pasar por el catch.
    const result = await work(await readDatasetWithAnswers());
    return result;
  } catch (error) {
    throw toServiceError(functionName, error, errorMessage);
  }
}

// La fecha de la búsqueda simulada reemplaza a la del archivo mientras dure la sesión.
function getLastSearchAt(client) {
  return lastSearches.has(client.id) ? lastSearches.get(client.id) : client.lastSearchAt;
}

function findClient(dataset, clientId, functionName) {
  const client = dataset.clients.find((item) => item.id === clientId);
  if (!client) {
    throw new ServiceError(functionName, 404, MESSAGES.clientNotFound);
  }
  return client;
}

function sortByName(items) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function getClassificationOf(recommendationId) {
  return classifications.get(recommendationId) || { classification: "pending", reason: null };
}

function isClassified(recommendationId) {
  return getClassificationOf(recommendationId).classification !== "pending";
}

function sortRecommendations(items) {
  return [...items].sort((a, b) => {
    const byPriority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (byPriority !== 0) {
      return byPriority;
    }
    const bySources = b.sources.length - a.sources.length;
    if (bySources !== 0) {
      return bySources;
    }
    return a.id.localeCompare(b.id);
  });
}

// D-V42: la fecha de una propuesta es la de su fuente más reciente. Las fechas son aaaa-mm-dd,
// así que el máximo por texto coincide con el máximo por fecha.
function latestSourceDateOf(sources) {
  return sources.reduce((latest, source) => (
    source.date !== null && (latest === null || source.date > latest) ? source.date : latest
  ), null);
}

function buildRecommendationViews(dataset, clientId) {
  const ofClient = dataset.recommendations.filter((item) => item.clientId === clientId);
  return sortRecommendations(ofClient).map((item, index) => {
    const { classification, reason } = getClassificationOf(item.id);
    return {
      id: item.id,
      position: index + 1,
      priority: item.priority,
      priorityReason: item.priorityReason,
      text: item.text,
      // D-V47: el producto es opcional en la versión 5; vacío se entrega como null.
      product: typeof item.product === "string" && item.product.trim() !== "" ? item.product.trim() : null,
      risk: item.risk,
      isNew: item.isNew,
      sources: item.sources,
      latestSourceDate: latestSourceDateOf(item.sources),
      classification,
      reason,
    };
  });
}

/**
 * Indica si el portal guarda en el backend de la versión 5 (D-V05, D-V11).
 * @returns {boolean} true solo con VITE_RADAR_API_URL y en modo sdl.
 */
export function isBackendEnabled() {
  return Boolean(import.meta.env.VITE_RADAR_API_URL) && getDatasetMode() === "sdl";
}

// Con backend, envía la escritura y deja que su falla suba como ServiceError con el texto de guardado.
// Sin backend no hace nada. Se llama después de validar y antes de aplicar en memoria (D-V05).
async function persistRemote(functionName, errorMessage, send) {
  if (!isBackendEnabled()) {
    return undefined;
  }
  const code = getSdlCode();
  if (code === null) {
    throw new ServiceError(functionName, 404, MESSAGES.invalidLink);
  }
  try {
    return await send(code);
  } catch (error) {
    throw new ServiceError(functionName, error instanceof ServiceError ? error.status : 500, errorMessage);
  }
}

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const STORED_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
// Base válida para revisar un ajuste guardado: solo trae las diferencias con la tabla (D-V24).
const VALID_BASE_ASSUMPTIONS = Object.fromEntries(ASSUMPTION_KEYS.map((key) => [key, [0, 1]]));

function isValidStoredAdjustment(adjustment) {
  if (!isPlainObject(adjustment) || !Object.keys(adjustment).every((key) => ASSUMPTION_KEYS.includes(key))) {
    return false;
  }
  const { errors } = validateAssumptions({ ...VALID_BASE_ASSUMPTIONS, ...adjustment });
  return Object.keys(adjustment).every((key) => errors[key] === undefined);
}

// Reemplaza la memoria con lo guardado en el backend (D-V05): el backend es la fuente de las respuestas.
// Lo guardado puede venir dañado o de otro conjunto, así que se descarta lo que no corresponde (D-V24).
function applyStoredAnswers(answers, dataset) {
  const stored = isPlainObject(answers) ? answers : {};
  const entriesOf = (group, validIds) => (
    isPlainObject(stored[group])
      ? Object.entries(stored[group]).filter(([id]) => STORED_ID_PATTERN.test(id) && validIds.has(id))
      : []
  );
  const recommendationIds = new Set(dataset.recommendations.map((item) => item.id));
  const clientIds = new Set(dataset.clients.map((client) => client.id));
  classifications.clear();
  costRatings.clear();
  costAdjustments.clear();
  lastSearches.clear();
  entriesOf("classifications", recommendationIds).forEach(([id, value]) => {
    if (isPlainObject(value) && CLASSIFICATION_VALUES.includes(value.classification)) {
      classifications.set(id, { classification: value.classification, reason: storedReason(value.reason) });
    }
  });
  entriesOf("costRatings", recommendationIds).forEach(([id, value]) => {
    if (isPlainObject(value) && COST_RATING_VALUES.includes(value.rating)) {
      costRatings.set(id, { rating: value.rating, reason: storedReason(value.reason) });
    }
  });
  entriesOf("costAdjustments", recommendationIds).forEach(([id, value]) => {
    if (isValidStoredAdjustment(value)) {
      costAdjustments.set(id, value);
    }
  });
  entriesOf("searches", clientIds).forEach(([id, value]) => {
    if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
      lastSearches.set(id, value);
    }
  });
}

/**
 * Indica si las respuestas se guardan en `localStorage` (D-V61).
 * @returns {boolean} true solo con VITE_RADAR_LOCAL_ANSWERS=true y sin backend.
 */
export function isLocalAnswersEnabled() {
  return import.meta.env.VITE_RADAR_LOCAL_ANSWERS === "true" && !isBackendEnabled();
}

const localAnswersKey = () => `radar-mp:${getVisitorTag()}`;

/**
 * Restaura las respuestas guardadas en el navegador con la misma validación que las del backend (D-V24).
 * Lo dañado o de otro conjunto se descarta; una falla de `localStorage` se ignora. Las búsquedas
 * restauradas vuelven a mostrar las propuestas pendientes de ese cliente.
 * @returns {Promise<void>} Resuelve cuando la memoria quedó cargada; no rechaza por fallas de almacenamiento.
 */
export async function loadLocalAnswers() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(localAnswersKey()));
  } catch {
    // Sin almacenamiento o con JSON dañado: se sigue solo en memoria.
  }
  if (isPlainObject(stored) && isPlainObject(stored.searches)) {
    // Antes de leer las propuestas: las pendientes de un cliente buscado ya deben verse al validar los ids.
    const clientIds = new Set((await readDataset()).clients.map((client) => client.id));
    Object.entries(stored.searches).forEach(([id, value]) => {
      if (clientIds.has(id) && typeof value === "string" && !Number.isNaN(Date.parse(value))) {
        searchedClients.add(id);
      }
    });
  }
  applyStoredAnswers(stored, await readDataset());
}

/**
 * Guarda en `localStorage` las respuestas de la sesión, con la forma que devuelve el backend (D-V61).
 * No hace nada si el plan B no está activo; una falla de almacenamiento se ignora.
 */
export function saveLocalAnswers() {
  if (!isLocalAnswersEnabled()) {
    return;
  }
  try {
    localStorage.setItem(localAnswersKey(), JSON.stringify({
      classifications: Object.fromEntries(classifications),
      costRatings: Object.fromEntries(costRatings),
      costAdjustments: Object.fromEntries(costAdjustments),
      searches: Object.fromEntries(lastSearches),
    }));
  } catch {
    // Almacenamiento lleno o bloqueado: las respuestas siguen en memoria.
  }
}

// Lee el conjunto activo; con el plan B, antes de la primera lectura restaura las respuestas guardadas.
async function readDatasetWithAnswers() {
  if (isLocalAnswersEnabled()) {
    await loadLocalAnswersOnce(loadLocalAnswers);
  }
  return readDataset();
}

// Campos permitidos por tipo de evento (V3.3 y D-V07): lista cerrada, sin textos libres.
const EVENT_FIELDS = {
  site_opened: [],
  tab_changed: ["tab"],
  client_opened: ["clientId"],
  classification_saved: ["recommendationId", "value"],
  cost_rated: ["recommendationId", "value"],
  assumptions_adjusted: ["recommendationId", "fields"],
  search_clicked: ["clientId"],
  // D-V43: `value` de la búsqueda por nombre es solo "text" o "empty"; el texto escrito nunca viaja.
  filter_changed: ["tab", "filter", "value"],
  // D-V53: se abre «Estado de los servicios» de un cliente.
  services_opened: ["clientId"],
};

const isEventValue = (value) => (
  typeof value === "string" || (Array.isArray(value) && value.every((item) => typeof item === "string"))
);

// Envía el evento sin esperar. Un 429 o una falla de red se reintenta una sola vez a los 2 segundos;
// si vuelve a fallar se descarta sin aviso (D-V07, D-V28).
function sendEvent(path, event) {
  apiClient.post(path, event).catch((error) => {
    if (error && (error.status === 429 || error.network === true)) {
      setTimeout(() => {
        apiClient.post(path, event).catch(() => {});
      }, EVENT_RETRY_DELAY_MS);
    }
  });
}

// Etiqueta de Clarity de cada evento (D-V59, tabla de 15.2). Devuelve null si faltan los campos.
const CLARITY_TAGS = {
  tab_changed: (data) => ["tab", data.tab],
  client_opened: (data) => ["client", data.clientId],
  search_clicked: (data) => ["search", data.clientId],
  services_opened: (data) => ["services", data.clientId],
  filter_changed: (data) => ["filter", [data.tab, data.filter, data.value].join("/")],
  classification_saved: (data) => ["classification", [data.recommendationId, data.value].join(" · ")],
  cost_rated: (data) => ["cost_rating", [data.recommendationId, data.value].join(" · ")],
  assumptions_adjusted: (data) => ["assumptions", [data.recommendationId, [].concat(data.fields).join(",")].join(" · ")],
};

function buildClarityTag(type, data) {
  const build = CLARITY_TAGS[type];
  if (!build || !data) {
    return undefined;
  }
  if (!EVENT_FIELDS[type].every((field) => isEventValue(data[field]))) {
    return undefined;
  }
  const [key, value] = build(data);
  return { key, value };
}

// D-V60: etiqueta de una respuesta con id, cliente, valor y motivo. El motivo se toma tal como lo escribió
// la persona, aunque la clasificación lo descarte al guardar. Clarity recorta a 255 caracteres.
function buildAnswerTag(key, recommendationId, clientName, value, reason) {
  const text = cleanReasonText(reason);
  return { key, value: [recommendationId, clientName, value, ...(text === "" ? [] : [text])].join(" · ") };
}

/**
 * Registra un evento de uso (D-V07). Con backend lo envía por POST sin esperar la respuesta; sin
 * backend lo guarda en una lista en memoria. Descarta los campos no permitidos del tipo y nunca rechaza.
 * @param {string} type Uno de los tipos de la sección V3.3; otro tipo se ignora.
 * Si Clarity está cargado, también le envía el evento y su etiqueta (D-V59).
 * @param {object} [data] Campos del evento (por ejemplo, { clientId }).
 * @param {{ key: string, value: string }} [clarityTag] Etiqueta con más detalle que los campos del evento
 *   (la respuesta con el cliente y el motivo, D-V60). Solo va a Clarity: nunca a la lista ni al backend.
 * @returns {Promise<void>} Resuelve siempre, sin esperar al backend.
 */
export function trackEvent(type, data = {}, clarityTag = undefined) {
  try {
    if (!Object.prototype.hasOwnProperty.call(EVENT_FIELDS, type)) {
      return Promise.resolve();
    }
    sendClarityEvent(type, clarityTag || buildClarityTag(type, data));
    const event = { type, visitId: getVisitId(), occurredAt: new Date().toISOString() };
    EVENT_FIELDS[type].forEach((field) => {
      if (data && isEventValue(data[field])) {
        event[field] = data[field];
      }
    });
    if (!isBackendEnabled()) {
      trackedEvents.push(event);
    } else if (getSdlCode() !== null) {
      sendEvent(`/sdl/${encodeURIComponent(getSdlCode())}/events`, event);
    }
  } catch {
    // Nunca rechaza: la analítica no debe romper la pantalla.
  }
  return Promise.resolve();
}

/**
 * Obtiene el usuario, su rol y el estado del enlace. En modo sdl el enlace es válido si el código
 * tiene formato, su archivo existe y pasa la validación; si no, devuelve `role: null` y no carga datos.
 * @returns {Promise<{ displayName: (string|null), role: ("SDL"|null), sdlCode: (string|null),
 *   linkStatus: ("valid"|"invalid") }>}
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function getMe() {
  try {
    await simulateRequest({ isRead: true });
    const dataset = await readDatasetWithAnswers();
    if (isBackendEnabled()) {
      // Después de validar el enlace: un código inválido no genera ninguna petición al backend.
      try {
        applyStoredAnswers(await apiClient.get(`/sdl/${encodeURIComponent(getSdlCode())}/answers`), dataset);
      } catch {
        throw new ServiceError("getMe", 500, MESSAGES.load);
      }
    }
    return {
      displayName: dataset.sdl.displayName,
      role: getScenario() === "denied" ? null : "SDL",
      sdlCode: getSdlCode(),
      linkStatus: "valid",
    };
  } catch (error) {
    if (error instanceof InvalidLinkError) {
      return { displayName: null, role: null, sdlCode: null, linkStatus: "invalid" };
    }
    throw toServiceError("getMe", error, MESSAGES.load);
  }
}

/**
 * Lista los clientes con sus conteos, ordenados por nombre.
 * @returns {Promise<Array<{ id: string, name: string, segment: string, recommendationCount: number,
 *   highPriorityCount: number, newCount: number, pendingCount: number, lastSearchAt: (string|null),
 *   country: (string|null), hasServices: boolean }>>} `hasServices` es true si el conjunto trae `services`
 *   para el cliente, aunque esté vacía (D-V50).
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function getClients() {
  return runOperation("getClients", { isRead: true }, (dataset) => {
    return sortByName(dataset.clients).map((client) => {
      const items = dataset.recommendations.filter((item) => item.clientId === client.id);
      return {
        id: client.id,
        name: client.name,
        segment: client.segment,
        country: client.country || null,
        hasServices: Array.isArray(client.services),
        recommendationCount: items.length,
        highPriorityCount: items.filter((item) => item.priority === "high").length,
        newCount: items.filter((item) => item.isNew).length,
        pendingCount: items.filter((item) => !isClassified(item.id)).length,
        lastSearchAt: getLastSearchAt(client),
      };
    });
  });
}

/**
 * Obtiene el criterio de prioridad y la lista completa de un cliente, sin tope.
 * Orden: prioridad (alta, media, baja), más fuentes primero, luego id.
 * @param {string} clientId Id del cliente.
 * @returns {Promise<{ criterion: string, lastSearchAt: (string|null), recommendations: object[] }>}
 * @throws {ServiceError} 404 si el cliente no existe; 500 si falla la carga.
 */
export async function getRecommendations(clientId) {
  return runOperation("getRecommendations", { isRead: true }, (dataset) => {
    const exists = dataset.clients.some((client) => client.id === clientId);
    // En el escenario vacío no hay clientes y la lista debe llegar vacía, no con 404.
    if (!exists && getScenario() !== "empty") {
      throw new ServiceError("getRecommendations", 404, MESSAGES.clientNotFound);
    }
    const client = dataset.clients.find((item) => item.id === clientId);
    return {
      criterion: dataset.criterion,
      lastSearchAt: client ? getLastSearchAt(client) : null,
      recommendations: buildRecommendationViews(dataset, clientId),
    };
  });
}

/**
 * Estado de los servicios de un cliente (D-V50, D-V51): por producto, la versión de la lectura que manda
 * entre el informe de MP y la bitácora. Solo lectura.
 * @param {string} clientId Id del cliente.
 * @returns {Promise<{ clientName: string, services: Array<{ product: string, version: string, updatedAt: string,
 *   source: { kind: ("mp"|"log"), type: string, reference: string, date: string } }> }>} Ordenados por producto
 *   en español; lista vacía si el cliente no trae `services`. `type` es «MP», «SR» o «CR».
 * @throws {ServiceError} 404 si el cliente no existe; 500 si falla la carga.
 */
export async function getServices(clientId) {
  return runOperation("getServices", { isRead: true }, (dataset) => {
    const client = dataset.clients.find((item) => item.id === clientId);
    if (!client) {
      throw new ServiceError("getServices", 404, MESSAGES.clientNotFound);
    }
    const services = (client.services || []).map((service) => {
      const { kind, type, version, date, reference } = pickServiceReading(service);
      return {
        product: service.product,
        version,
        updatedAt: date,
        source: { kind, type: kind === "mp" ? "MP" : type, reference, date },
      };
    });
    services.sort((a, b) => a.product.localeCompare(b.product, "es"));
    return { clientName: client.name, services };
  });
}

/**
 * Simulacro de la búsqueda de propuestas (D-10): espera, actualiza en memoria la fecha de la
 * última búsqueda del cliente y cuenta sus propuestas nuevas. No analiza nada ni cambia la lista.
 * @param {string} clientId Id del cliente.
 * @returns {Promise<{ clientId: string, clientName: string, searchedAt: string, newCount: number }>}
 * @throws {ServiceError} 404 si el cliente no existe; 500 si falla (también en el escenario "error").
 */
export async function searchProposals(clientId) {
  const options = { isRead: true, latencyMs: getSearchLatencyMs(), errorMessage: MESSAGES.search };
  return runOperation("searchProposals", options, async (dataset) => {
    const client = findClient(dataset, clientId, "searchProposals");
    let searchedAt = new Date().toISOString();
    // D-V36: con backend la hora la pone el servidor y se usa la que devuelve.
    const saved = await persistRemote("searchProposals", MESSAGES.search, (code) => {
      return apiClient.put(`/sdl/${encodeURIComponent(code)}/searches/${encodeURIComponent(client.id)}`, {});
    });
    if (isBackendEnabled()) {
      if (!saved || typeof saved.searchedAt !== "string" || Number.isNaN(Date.parse(saved.searchedAt))) {
        throw new ServiceError("searchProposals", 500, MESSAGES.search);
      }
      searchedAt = saved.searchedAt;
    }
    lastSearches.set(client.id, searchedAt);
    saveLocalAnswers();
    // HTML compartible: la búsqueda muestra las propuestas que salieron de documentos posteriores.
    const revealedCount = await revealPendingProposals(client.id);
    return {
      clientId: client.id,
      clientName: client.name,
      searchedAt,
      newCount: revealedCount > 0
        ? revealedCount
        : dataset.recommendations.filter((item) => item.clientId === client.id && item.isNew).length,
      revealedCount,
    };
  });
}

function validateReason(classification, reason) {
  if (!REASON_REQUIRED.includes(classification)) {
    return null;
  }
  const trimmed = cleanReasonText(reason);
  if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) {
    throw new ServiceError("saveClassification", 400, MESSAGES.invalidReason);
  }
  return trimmed;
}

/**
 * Guarda la clasificación de una recomendación; reemplaza la anterior.
 * @param {string} recommendationId Id de la recomendación.
 * @param {{ classification: string, reason?: string }} payload El motivo es obligatorio con
 *   "incorrect" y "noValue" (5 a 300 caracteres) y se descarta con las demás.
 * @returns {Promise<object>} La recomendación actualizada.
 * @throws {ServiceError} 400 clasificación o motivo no válidos; 404 si no existe.
 */
export async function saveClassification(recommendationId, { classification, reason } = {}) {
  return runOperation("saveClassification", { isRead: false }, async (dataset) => {
    if (!CLASSIFICATION_VALUES.includes(classification)) {
      throw new ServiceError("saveClassification", 400, MESSAGES.invalidClassification);
    }
    const target = dataset.recommendations.find((item) => item.id === recommendationId);
    if (!target) {
      throw new ServiceError("saveClassification", 404, MESSAGES.recommendationNotFound);
    }
    const cleanReason = validateReason(classification, reason);
    await persistRemote("saveClassification", MESSAGES.saveClassification, (code) => {
      return apiClient.put(`/sdl/${encodeURIComponent(code)}/classifications/${encodeURIComponent(recommendationId)}`, { classification, reason: cleanReason });
    });
    if (classification === "pending") {
      classifications.delete(recommendationId);
    } else {
      classifications.set(recommendationId, { classification, reason: cleanReason });
    }
    saveLocalAnswers();
    // El evento lleva el valor elegido, nunca el motivo (D-V08); solo la etiqueta de Clarity lleva el motivo (D-V60).
    const clientName = dataset.clients.find((item) => item.id === target.clientId).name;
    trackEvent(
      "classification_saved",
      { recommendationId, value: classification },
      buildAnswerTag("classification", recommendationId, clientName, classification, reason),
    );
    return buildRecommendationViews(dataset, target.clientId).find((item) => item.id === recommendationId);
  });
}

function buildSummary(dataset) {
  return sortByName(dataset.clients).map((client) => {
    const items = dataset.recommendations.filter((item) => item.clientId === client.id);
    const classified = items.filter((item) => isClassified(item.id));
    const countOf = (value) => classified.filter((item) => getClassificationOf(item.id).classification === value).length;
    // «Sin valor» cuenta como correcta: solo «Incorrecta» resta.
    const correct = classified.length - countOf("incorrect");
    return {
      clientId: client.id,
      clientName: client.name,
      classifiedCount: classified.length,
      totalCount: items.length,
      correctPercentage: classified.length === 0 ? null : Math.round((correct / classified.length) * 100),
      toClientCount: countOf("toClient"),
      toSalesCount: countOf("toSales"),
    };
  });
}

/**
 * Resume las clasificaciones de la sesión por cliente.
 * @returns {Promise<Array<{ clientId: string, clientName: string, classifiedCount: number,
 *   totalCount: number, correctPercentage: (number|null), toClientCount: number, toSalesCount: number }>>}
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function getSessionSummary() {
  return runOperation("getSessionSummary", { isRead: true }, buildSummary);
}

// Un campo que empieza con = + - @, tabulador o retorno de carro se antecede con
// apóstrofo para que la hoja de cálculo no lo ejecute como fórmula (sección 9.6 de la guía).
function toCsvField(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsvRow(fields) {
  return fields.map(toCsvField).join(",");
}

/**
 * Genera el CSV del resumen de la sesión (UTF-8 con BOM, filas summary y detail).
 * @returns {Promise<{ fileName: string, blob: Blob }>} fileName: radar-mp-resumen-aaaa-mm-dd-hhmm.csv
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function exportSessionSummary() {
  return runOperation("exportSessionSummary", { isRead: true }, (dataset) => {
    const lines = [CSV_HEADER];
    buildSummary(dataset).forEach((row) => {
      lines.push(toCsvRow([
        "summary", row.clientName, "", "", "", "", "",
        row.classifiedCount, row.totalCount, row.correctPercentage, row.toClientCount, row.toSalesCount,
      ]));
    });
    sortByName(dataset.clients).forEach((client) => {
      buildRecommendationViews(dataset, client.id)
        .filter((item) => item.classification !== "pending")
        .forEach((item) => {
          lines.push(toCsvRow([
            "detail", client.name, item.id, item.position, item.priority, item.classification, item.reason,
            "", "", "", "", "",
          ]));
        });
    });
    return {
      fileName: `radar-mp-resumen-${moment().format("YYYY-MM-DD-HHmm")}.csv`,
      blob: new Blob([`﻿${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" }),
    };
  });
}

// ---------------------------------------------------------------------------
// Calculadora del costo de no actuar (proto/03-spec.md, sección C4.2, versión 4).
// ---------------------------------------------------------------------------

const COST_RATING_VALUES = ["pending", "credibleWouldUse", "credibleWouldNotUse", "notCredible"];
const COST_REASON_REQUIRED = ["credibleWouldNotUse", "notCredible"];
const COST_REASON_MIN = 10;

// Categoría deducida de la razón de prioridad cuando el archivo no trae riskCategory (D-C06).
// Incluye las razones del criterio de los skills y las de demo.json.
const PRIORITY_REASON_TO_CATEGORY = new Map(Object.entries({
  "Producto fuera de soporte": "unsupported_product",
  "Falla recurrente en bitácoras": "recurring_failure",
  "Recurrente en bitácoras": "recurring_failure",
  "Riesgo de pérdida de datos": "data_loss",
  "Componente crítico sin redundancia": "no_redundancy",
  "Hallazgo repetido sin atender": "repeated_finding",
  "Capacidad al límite": "capacity_limit",
  "Vencimiento próximo": "upcoming_expiration",
  "Pendiente abierto en bitácora": "open_ticket",
  "Pendiente en bitácora": "open_ticket",
  "Hallazgo confirmado por incidente": "confirmed_by_incident",
  "Hallazgo del preventivo": "pm_finding",
  "Otro hallazgo del preventivo": "pm_finding",
  "Mejora sugerida": "improvement",
  "Mejora repetida sin atender": "improvement",
}));

const COST_CSV_HEADER = [
  "row_type", "client", "recommendation_id", "position", "priority", "risk_category", "rating", "reason",
  "adjustments", "client_cost_low", "client_cost_central", "client_cost_high", "gbm_cost_low", "gbm_cost_central",
  "gbm_cost_high", "action_low", "action_central", "action_high", "balance", "balance_ratio", "high_rated",
  "high_total", "credible_would_use", "credible_would_use_percentage", "credible_would_not_use", "not_credible",
  "adjusted_count",
].join(",");

// Columnas de detalle (de recommendation_id a balance_ratio), vacías en las filas summary y total.
const COST_DETAIL_COLUMN_COUNT = 18;

// Como runOperation, pero entrega también la tabla de supuestos: la del conjunto activo
// o, si no la trae, la de demo.json (D-C05).
async function runCostOperation(functionName, { isRead }, work) {
  try {
    await simulateRequest({ isRead });
    const dataset = await readDatasetWithAnswers();
    const table = dataset.costAssumptions || (await readDefaultCostAssumptions());
    const result = await work(dataset, table);
    return result;
  } catch (error) {
    throw toServiceError(functionName, error, MESSAGES.load);
  }
}

const copyPair = (pair) => (pair ? [pair[0], pair[1]] : null);
const samePair = (a, b) => (a === null || b === null ? a === b : a[0] === b[0] && a[1] === b[1]);

function resolveCategory(item, table) {
  // hasOwnProperty: un texto del archivo como «constructor» no debe resolver a una clave heredada.
  const hasCategory = (key) => Object.prototype.hasOwnProperty.call(table.categories, key);
  if (item.riskCategory && hasCategory(item.riskCategory)) {
    return { key: item.riskCategory, source: "dataset" };
  }
  const deduced = PRIORITY_REASON_TO_CATEGORY.get(item.priorityReason.trim());
  if (deduced && hasCategory(deduced)) {
    return { key: deduced, source: "priorityReason" };
  }
  return null;
}

function buildTableAssumptions(categoryKey, table, client) {
  const category = table.categories[categoryKey];
  const values = {
    hourlyCost: copyPair(client.hourlyCost === undefined ? null : client.hourlyCost),
    offHoursRate: copyPair(table.globals.offHoursRate),
    actionRate: copyPair(table.globals.actionRate),
  };
  CATEGORY_ASSUMPTION_KEYS.forEach((key) => {
    values[key] = copyPair(category[key]);
  });
  return values;
}

function buildCostRow(item, position, client, table) {
  const category = resolveCategory(item, table);
  const { rating, reason } = costRatings.get(item.id) || { rating: "pending", reason: null };
  const row = {
    id: item.id,
    position,
    priority: item.priority,
    priorityReason: item.priorityReason,
    text: item.text,
    risk: item.risk,
    riskCategory: null,
    categoryLabel: null,
    categorySource: null,
    tableAssumptions: null,
    assumptions: null,
    adjustedFields: [],
    estimate: null,
    notApplicable: false,
    rating,
    reason,
  };
  if (!category) {
    return row;
  }
  const tableAssumptions = buildTableAssumptions(category.key, table, client);
  const assumptions = { ...tableAssumptions, ...(costAdjustments.get(item.id) || {}) };
  // Una mejora no tiene una falla que costear: no se calcula ni se califica (D-C19).
  const notApplicable = NOT_CALCULATED_CATEGORIES.includes(category.key);
  return {
    ...row,
    riskCategory: category.key,
    categoryLabel: table.categories[category.key].label,
    categorySource: category.source,
    tableAssumptions,
    assumptions,
    adjustedFields: ASSUMPTION_KEYS.filter((key) => !samePair(assumptions[key], tableAssumptions[key])),
    estimate: notApplicable ? null : calculateCost(assumptions),
    notApplicable,
  };
}

// Filas de costo de un cliente, en el mismo orden y con la misma posición que Propuestas.
function buildCostRows(dataset, client, table) {
  const ofClient = dataset.recommendations.filter((item) => item.clientId === client.id);
  return sortRecommendations(ofClient).map((item, index) => buildCostRow(item, index + 1, client, table));
}

function findRecommendationWithClient(dataset, recommendationId, functionName) {
  const target = dataset.recommendations.find((item) => item.id === recommendationId);
  if (!target) {
    throw new ServiceError(functionName, 404, MESSAGES.recommendationNotFound);
  }
  const client = dataset.clients.find((item) => item.id === target.clientId);
  return { target, client };
}

function findCostRow(dataset, table, target, client) {
  return buildCostRows(dataset, client, table).find((row) => row.id === target.id);
}

/**
 * Tabla de supuestos provisional, para mostrarla en solo lectura.
 * @returns {Promise<{ isProvisional: boolean, globals: object, categories: object[] }>} Categorías en
 *   el orden de RISK_CATEGORY_KEYS.
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function getCostAssumptions() {
  return runCostOperation("getCostAssumptions", { isRead: true }, (dataset, table) => ({
    isProvisional: true,
    globals: { offHoursRate: copyPair(table.globals.offHoursRate), actionRate: copyPair(table.globals.actionRate) },
    categories: RISK_CATEGORY_KEYS.filter((key) => table.categories[key]).map((key) => ({
      key,
      ...table.categories[key],
    })),
  }));
}

/**
 * Costo de no actuar y de actuar de cada propuesta de un cliente.
 * @param {string} clientId Id del cliente.
 * @returns {Promise<{ clientId: string, clientName: string, hourlyCost: (number[]|null),
 *   recommendations: object[] }>} Filas con la forma de la sección 4.2 de la spec.
 * @throws {ServiceError} 404 si el cliente no existe; 500 si falla la carga.
 */
export async function getCostEstimates(clientId) {
  return runCostOperation("getCostEstimates", { isRead: true }, (dataset, table) => {
    const client = dataset.clients.find((item) => item.id === clientId);
    if (!client) {
      // En el escenario vacío no hay clientes y la lista debe llegar vacía, no con 404.
      if (getScenario() === "empty") {
        return { clientId, clientName: "", hourlyCost: null, recommendations: [] };
      }
      throw new ServiceError("getCostEstimates", 404, MESSAGES.clientNotFound);
    }
    return {
      clientId: client.id,
      clientName: client.name,
      hourlyCost: copyPair(client.hourlyCost === undefined ? null : client.hourlyCost),
      recommendations: buildCostRows(dataset, client, table),
    };
  });
}

/**
 * Guarda el ajuste de supuestos de una propuesta. Solo se guardan los que difieren de la tabla;
 * si no queda ninguno, se borra el ajuste.
 * @param {string} recommendationId Id de la propuesta.
 * @param {Object<string, (number[]|null)>} assumptions Los nueve supuestos de ASSUMPTION_KEYS.
 * @returns {Promise<object>} La fila actualizada.
 * @throws {ServiceError} 400 supuestos no válidos (campo en details); 404; 409 sin categoría o mejora.
 */
export async function saveCostAdjustment(recommendationId, assumptions) {
  return runCostOperation("saveCostAdjustment", { isRead: false }, async (dataset, table) => {
    const { target, client } = findRecommendationWithClient(dataset, recommendationId, "saveCostAdjustment");
    const current = findCostRow(dataset, table, target, client);
    if (!current.riskCategory) {
      throw new ServiceError("saveCostAdjustment", 409, MESSAGES.noCategoryAdjust);
    }
    if (current.notApplicable) {
      throw new ServiceError("saveCostAdjustment", 409, MESSAGES.notApplicableAdjust);
    }
    const { valid, errors } = validateAssumptions(assumptions);
    if (!valid) {
      throw new ServiceError("saveCostAdjustment", 400, MESSAGES.invalidAssumptions, Object.keys(errors).join(", "));
    }
    const normalized = normalizeAssumptions(assumptions);
    const differences = {};
    ASSUMPTION_KEYS.forEach((key) => {
      const value = copyPair(normalized[key]);
      if (!samePair(value, current.tableAssumptions[key])) {
        differences[key] = value;
      }
    });
    await persistRemote("saveCostAdjustment", MESSAGES.saveCostAdjustment, (code) => {
      return apiClient.put(`/sdl/${encodeURIComponent(code)}/cost-adjustments/${encodeURIComponent(recommendationId)}`, { assumptions: differences });
    });
    if (Object.keys(differences).length === 0) {
      costAdjustments.delete(recommendationId);
    } else {
      costAdjustments.set(recommendationId, differences);
    }
    saveLocalAnswers();
    trackEvent("assumptions_adjusted", { recommendationId, fields: Object.keys(differences) });
    return findCostRow(dataset, table, target, client);
  });
}

function validateCostReason(rating, reason) {
  if (!COST_REASON_REQUIRED.includes(rating)) {
    return null;
  }
  const trimmed = cleanReasonText(reason);
  if (trimmed.length < COST_REASON_MIN || trimmed.length > REASON_MAX) {
    throw new ServiceError("saveCostRating", 400, MESSAGES.invalidCostReason);
  }
  return trimmed;
}

/**
 * Guarda la calificación del rango de una propuesta; reemplaza la anterior.
 * @param {string} recommendationId Id de la propuesta.
 * @param {{ rating: string, reason?: string }} payload El motivo es obligatorio (10 a 300
 *   caracteres) con "credibleWouldNotUse" y "notCredible", y se descarta con las demás.
 * @returns {Promise<object>} La fila actualizada.
 * @throws {ServiceError} 400 calificación o motivo no válidos; 404; 409 sin categoría o mejora.
 */
export async function saveCostRating(recommendationId, { rating, reason } = {}) {
  return runCostOperation("saveCostRating", { isRead: false }, async (dataset, table) => {
    if (!COST_RATING_VALUES.includes(rating)) {
      throw new ServiceError("saveCostRating", 400, MESSAGES.invalidRating);
    }
    const { target, client } = findRecommendationWithClient(dataset, recommendationId, "saveCostRating");
    const current = findCostRow(dataset, table, target, client);
    if (!current.riskCategory) {
      throw new ServiceError("saveCostRating", 409, MESSAGES.noCategoryRate);
    }
    if (current.notApplicable) {
      throw new ServiceError("saveCostRating", 409, MESSAGES.notApplicableRate);
    }
    const cleanReason = validateCostReason(rating, reason);
    await persistRemote("saveCostRating", MESSAGES.saveCostRating, (code) => {
      return apiClient.put(`/sdl/${encodeURIComponent(code)}/cost-ratings/${encodeURIComponent(recommendationId)}`, { rating, reason: cleanReason });
    });
    if (rating === "pending") {
      costRatings.delete(recommendationId);
    } else {
      costRatings.set(recommendationId, { rating, reason: cleanReason });
    }
    saveLocalAnswers();
    trackEvent(
      "cost_rated",
      { recommendationId, value: rating },
      buildAnswerTag("cost_rating", recommendationId, client.name, rating, reason),
    );
    return findCostRow(dataset, table, target, client);
  });
}

function summarizeCostRows(rows, clientId, clientName) {
  const highs = rows.filter((row) => row.priority === "high");
  const rated = highs.filter((row) => row.rating !== "pending");
  const countOf = (value) => rated.filter((row) => row.rating === value).length;
  const credibleWouldUseCount = countOf("credibleWouldUse");
  return {
    clientId,
    clientName,
    highRatedCount: rated.length,
    highTotalCount: highs.length,
    credibleWouldUseCount,
    // Sobre las altas calificadas, no sobre el total: es la señal de ASM-02.
    credibleWouldUsePercentage: rated.length === 0 ? null : Math.round((credibleWouldUseCount / rated.length) * 100),
    credibleWouldNotUseCount: countOf("credibleWouldNotUse"),
    notCredibleCount: countOf("notCredible"),
    adjustedCount: rows.filter((row) => costAdjustments.has(row.id)).length,
  };
}

function buildCostSummary(dataset, table) {
  const perClient = sortByName(dataset.clients).map((client) => ({
    client,
    rows: buildCostRows(dataset, client, table),
  }));
  return {
    perClient,
    clients: perClient.map(({ client, rows }) => summarizeCostRows(rows, client.id, client.name)),
    // El total se calcula sobre todas las filas, no promediando porcentajes.
    total: summarizeCostRows(perClient.flatMap(({ rows }) => rows), null, null),
  };
}

/**
 * Resume las calificaciones de la calculadora por cliente y en total (señal de ASM-02).
 * @returns {Promise<{ clients: object[], total: object }>}
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function getCostSummary() {
  return runCostOperation("getCostSummary", { isRead: true }, (dataset, table) => {
    const { clients, total } = buildCostSummary(dataset, table);
    return { clients, total };
  });
}

function formatAdjustments(row) {
  return row.adjustedFields
    .map((key) => {
      const pair = row.assumptions[key];
      return `${key}=${pair ? `${pair[0]}-${pair[1]}` : "sin dato"}`;
    })
    .join("; ");
}

function summaryCsvRow(rowType, summary) {
  return toCsvRow([
    rowType, summary.clientName, ...Array(COST_DETAIL_COLUMN_COUNT).fill(""),
    summary.highRatedCount, summary.highTotalCount, summary.credibleWouldUseCount,
    summary.credibleWouldUsePercentage, summary.credibleWouldNotUseCount, summary.notCredibleCount,
    summary.adjustedCount,
  ]);
}

function detailCsvRow(clientName, row) {
  const { estimate } = row;
  const triple = (cost) => (cost ? [cost.low, cost.central, cost.high] : ["", "", ""]);
  const { ratio } = estimate.balance;
  return toCsvRow([
    "detail", clientName, row.id, row.position, row.priority, row.riskCategory, row.rating, row.reason,
    formatAdjustments(row),
    ...triple(estimate.clientCost), ...triple(estimate.gbmCost), ...triple(estimate.actionCost),
    estimate.balance.kind, ratio === null ? "" : ratio.toFixed(2),
    "", "", "", "", "", "", "",
  ]);
}

/**
 * Genera el CSV de la calculadora: calificaciones, motivos y ajustes (UTF-8 con BOM).
 * @returns {Promise<{ fileName: string, blob: Blob }>} fileName: radar-mp-costo-aaaa-mm-dd-hhmm.csv
 * @throws {ServiceError} 500 si falla la carga.
 */
export async function exportCostSummary() {
  return runCostOperation("exportCostSummary", { isRead: true }, (dataset, table) => {
    const { perClient, clients, total } = buildCostSummary(dataset, table);
    const lines = [COST_CSV_HEADER];
    clients.forEach((summary) => lines.push(summaryCsvRow("summary", summary)));
    lines.push(summaryCsvRow("total", total));
    perClient.forEach(({ client, rows }) => {
      rows
        .filter((row) => row.estimate && (row.rating !== "pending" || row.adjustedFields.length > 0))
        .forEach((row) => lines.push(detailCsvRow(client.name, row)));
    });
    return {
      fileName: `radar-mp-costo-${moment().format("YYYY-MM-DD-HHmm")}.csv`,
      blob: new Blob([`\uFEFF${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" }),
    };
  });
}
