// Validación de entrada con lista blanca (proto/03-spec.md, sección V3.4; guía 9.5).
// Cada función devuelve el dato ya limpio o lanza RequestError. Los mensajes nombran el campo y
// nunca repiten el valor recibido.

/** Error de solicitud: el controlador lo convierte en la respuesta { success: false, data: null, message }. */
export class RequestError extends Error {
  /**
   * @param {number} status Estado HTTP (400 o 404).
   * @param {string} message Texto en español para quien llama.
   */
  constructor(status, message) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export const MESSAGES = {
  badRequest: "La solicitud no es válida.",
  invalidLink: "El enlace no es válido.",
  notFound: "El recurso no existe.",
  eventLimit: "Se alcanzó el límite de eventos.",
};

const MAX_BODY_BYTES = 4096;
/** Largo máximo del cuerpo en base64: ceil(4096 / 3) * 4. Se mide antes de decodificar (D-V23). */
export const MAX_BASE64_CHARS = 5464;
const REASON_MAX = 300;
const MAX_NUMBER = 1_000_000_000;
/** Ventana de fechas aceptadas respecto de la hora del servidor (D-V15). */
const MAX_DATE_OFFSET_MS = 24 * 3600 * 1000;

// Caracteres que se quitan del motivo (D-V35): control (Cc), formato (Cf, incluye los de dirección,
// U+200B y U+FEFF) y los separadores de línea y de párrafo U+2028 y U+2029. El salto de línea (\n)
// se conserva: se reinserta en el reemplazo. Esta expresión DEBE coincidir con la del service del
// portal (prototipo/web/src/api/services/radar-mp.service.js): un motivo que pasa en pantalla debe
// pasar aquí y quedar igual. Si cambia una, cambia la otra.
const REASON_STRIPPED_CHARS = /[\p{Cc}\p{Cf}\u2028\u2029]/gu;

/** Formato del código del SDL: de 10 a 12 caracteres (V3.1, revisión 5.1, D-V16). */
export const CODE_PATTERN = /^[A-Z0-9]{10,12}$/;
/** Formato de recId y clientId. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

// Copias de los valores del portal (helpers.js y calculate-cost.js). Si cambian allá, cambian aquí.
export const CLASSIFICATIONS = ["pending", "toClient", "toSales", "incorrect", "noValue"];
export const RATINGS = ["pending", "credibleWouldUse", "credibleWouldNotUse", "notCredible"];
export const ASSUMPTION_KEYS = [
  "probability", "downtimeHours", "hourlyCost", "otherCosts", "offHoursHours",
  "offHoursRate", "actionHours", "actionRate", "equipmentCost",
];
const TABS = ["clientes", "propuestas", "resumen"];
// Códigos de país de clientes[].country (spec 13.2). DEBE coincidir con la lista de helpers.js del
// portal (prototipo/web/src/...): si cambia una, cambia la otra.
export const COUNTRY_CODES = ["CR", "DO", "GT", "HN", "NI", "PA", "SV"];
// Valores permitidos de filter_changed según pestaña y filtro (D-V43). El texto de la búsqueda
// nunca llega: solo "text" o "empty".
const FILTER_VALUES = {
  clientes: { name: ["text", "empty"], country: ["all", ...COUNTRY_CODES] },
  // D-V49: del producto solo viaja si hay uno elegido; el nombre nunca llega.
  propuestas: {
    priority: ["all", "high", "medium", "low"],
    sort: ["priority", "newest", "oldest"],
    product: ["selected", "all"],
  },
};

// Motivo obligatorio y mínimo de caracteres por valor; con los demás valores se descarta.
const CLASSIFICATION_REASON_MIN = { incorrect: 5, noValue: 5 };
const RATING_REASON_MIN = { credibleWouldNotUse: 10, notCredible: 10 };

/** Campos permitidos por tipo de evento, además de type, visitId y occurredAt (V3.3). */
export const EVENT_FIELDS = {
  site_opened: [],
  tab_changed: ["tab"],
  client_opened: ["clientId"],
  classification_saved: ["recommendationId", "value"],
  cost_rated: ["recommendationId", "value"],
  assumptions_adjusted: ["recommendationId", "fields"],
  search_clicked: ["clientId"],
  filter_changed: ["tab", "filter", "value"],
  // D-V53: se abre «Estado de los servicios» de un cliente.
  services_opened: ["clientId"],
};

const has = (object, key) => Object.hasOwn(object, key);
const isText = (value) => typeof value === "string";

function invalidField(field) {
  return new RequestError(400, `El campo «${field}» no es válido.`);
}

/**
 * Valida el contenido de allowed-ids.json (D-V14) y lo deja listo para consultar.
 * @param {Object<string, { recommendations: string[], clients: string[] }>} raw
 * @returns {Object<string, { recommendations: Set<string>, clients: Set<string> }>}
 * @throws {Error} Si falta, está vacío o tiene un código o un id con formato inválido (falla al
 *   arrancar, no por solicitud).
 */
export function parseAllowedIds(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).length === 0) {
    throw new Error("allowed-ids.json está vacío o falta: corra deploy/build-allowed-ids.mjs antes de sam build.");
  }
  const allowed = {};
  for (const [code, lists] of Object.entries(raw)) {
    if (!CODE_PATTERN.test(code)) {
      throw new Error("allowed-ids.json tiene un código con formato inválido (10 a 12 caracteres A-Z y 0-9).");
    }
    const valid = lists !== null && typeof lists === "object"
      && ["recommendations", "clients"].every((key) => Array.isArray(lists[key]) && lists[key].every((id) => isText(id) && ID_PATTERN.test(id)));
    if (!valid) {
      throw new Error("allowed-ids.json tiene ids con formato inválido o le faltan listas.");
    }
    allowed[code] = { recommendations: new Set(lists.recommendations), clients: new Set(lists.clients) };
  }
  return allowed;
}

/**
 * Comprueba el tamaño y que el cuerpo sea un objeto JSON.
 * @param {string|null|undefined} rawBody Cuerpo ya decodificado de base64.
 * @returns {Object} El objeto recibido.
 * @throws {RequestError} 400 «La solicitud no es válida.»
 */
export function parseBody(rawBody) {
  if (!isText(rawBody) || Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    throw new RequestError(400, MESSAGES.badRequest);
  }
  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    throw new RequestError(400, MESSAGES.badRequest);
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError(400, MESSAGES.badRequest);
  }
  return body;
}

/**
 * @param {string} code Código de la ruta.
 * @param {Object} allowedIds Resultado de parseAllowedIds; sus claves son los códigos válidos.
 * @returns {string} El mismo código.
 * @throws {RequestError} 404 «El enlace no es válido.»
 */
export function validateCode(code, allowedIds) {
  if (!isText(code) || !CODE_PATTERN.test(code) || !Object.hasOwn(allowedIds, code)) {
    throw new RequestError(404, MESSAGES.invalidLink);
  }
  return code;
}

/**
 * Comprueba que el id pertenece al conjunto del código (D-V14). Va después de validateId.
 * @param {Set<string>} knownIds Ids de recomendaciones o de clientes del código.
 * @param {string} id
 * @returns {string} El mismo id.
 * @throws {RequestError} 404 «El recurso no existe.»
 */
export function validateKnownId(knownIds, id) {
  if (!knownIds.has(id)) {
    throw new RequestError(404, MESSAGES.notFound);
  }
  return id;
}

/**
 * La solicitud con cuerpo debe declarar JSON; así un formulario de otro sitio no pasa sin la
 * verificación previa de CORS (D-V23).
 * @param {string|undefined} contentType Valor de la cabecera content-type.
 * @throws {RequestError} 400 «La solicitud no es válida.»
 */
export function requireJsonContentType(contentType) {
  if (!isText(contentType) || !contentType.trim().toLowerCase().startsWith("application/json")) {
    throw new RequestError(400, MESSAGES.badRequest);
  }
}

/**
 * @param {*} value recId o clientId.
 * @param {string} field Nombre del campo para el mensaje.
 * @returns {string}
 * @throws {RequestError} 400 con el campo.
 */
export function validateId(value, field) {
  if (!isText(value) || !ID_PATTERN.test(value)) {
    throw invalidField(field);
  }
  return value;
}

/**
 * Fecha ISO 8601 con hora y zona, día que existe en el calendario y a menos de 24 horas de `now`.
 * @param {*} value
 * @param {string} field
 * @param {Date} now Hora del servidor (inyectable en las pruebas).
 * @returns {string}
 * @throws {RequestError} 400 con el campo.
 */
export function validateIsoDate(value, field, now) {
  const match = isText(value) ? ISO_PATTERN.exec(value) : null;
  if (!match) {
    throw invalidField(field);
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw invalidField(field);
  }
  if (Math.abs(Date.parse(value) - now.getTime()) >= MAX_DATE_OFFSET_MS) {
    throw invalidField(field);
  }
  return value;
}

// Motivo: obligatorio con los valores de `minByValue`, descartado con los demás. Debe ser UTF-8 bien
// formado; se le quitan los caracteres de REASON_STRIPPED_CHARS salvo el salto de línea, se normaliza
// a NFC y se recorta, y solo entonces se mide (D-V23, D-V35).
function validateReason(value, reason, minByValue) {
  if (!has(minByValue, value)) {
    return null;
  }
  let text = isText(reason) ? reason : "";
  if (!text.isWellFormed()) {
    throw new RequestError(400, "El campo «reason» no es válido: el texto está mal formado.");
  }
  text = text.replace(REASON_STRIPPED_CHARS, (char) => (char === "\n" ? char : "")).normalize("NFC").trim();
  if (text.length < minByValue[value] || text.length > REASON_MAX) {
    throw new RequestError(400, `El campo «reason» no es válido: debe tener entre ${minByValue[value]} y ${REASON_MAX} caracteres.`);
  }
  return text;
}

/**
 * @param {Object} body `{ classification, reason }`
 * @returns {{ classification: string, reason: (string|null) }}
 */
export function validateClassificationBody(body) {
  if (!isText(body.classification) || !CLASSIFICATIONS.includes(body.classification)) {
    throw invalidField("classification");
  }
  return {
    classification: body.classification,
    reason: validateReason(body.classification, body.reason, CLASSIFICATION_REASON_MIN),
  };
}

/**
 * @param {Object} body `{ rating, reason }`
 * @returns {{ rating: string, reason: (string|null) }}
 */
export function validateRatingBody(body) {
  if (!isText(body.rating) || !RATINGS.includes(body.rating)) {
    throw invalidField("rating");
  }
  return { rating: body.rating, reason: validateReason(body.rating, body.reason, RATING_REASON_MIN) };
}

// Copia de validateAssumptions del portal: par de números finitos, >= 0, mínimo <= máximo y
// probabilidad <= 100; null solo en hourlyCost. Tope de 1e9 propio del backend (D-V23).
function isValidPair(key, pair) {
  if (pair === null) {
    return key === "hourlyCost";
  }
  if (!Array.isArray(pair) || pair.length !== 2) {
    return false;
  }
  const [min, max] = pair;
  const finite = (n) => typeof n === "number" && Number.isFinite(n);
  if (!finite(min) || !finite(max) || min < 0 || max < 0 || min > max || max > MAX_NUMBER) {
    return false;
  }
  return key !== "probability" || max <= 100;
}

/**
 * @param {Object} body `{ assumptions }` con solo las claves que difieren de la tabla; vacío borra.
 * @returns {Object<string, (number[]|null)>}
 */
export function validateAdjustmentBody(body) {
  const { assumptions } = body;
  if (assumptions === null || typeof assumptions !== "object" || Array.isArray(assumptions)) {
    throw invalidField("assumptions");
  }
  const clean = {};
  for (const key of Object.keys(assumptions)) {
    // No se nombra la clave desconocida para no devolver texto recibido.
    if (!ASSUMPTION_KEYS.includes(key)) {
      throw invalidField("assumptions");
    }
    if (!isValidPair(key, assumptions[key])) {
      throw invalidField(`assumptions.${key}`);
    }
    clean[key] = assumptions[key] === null ? null : [assumptions[key][0], assumptions[key][1]];
  }
  return clean;
}

/**
 * Evento de uso (V3.3): tipo de la lista, solo sus campos y ninguno más.
 * @param {Object} body
 * @param {Date} now Hora del servidor.
 * @returns {Object} El evento limpio.
 */
export function validateEvent(body, now) {
  if (!isText(body.type) || !has(EVENT_FIELDS, body.type)) {
    throw invalidField("type");
  }
  const allowed = ["type", "visitId", "occurredAt", ...EVENT_FIELDS[body.type]];
  if (!Object.keys(body).every((key) => allowed.includes(key))) {
    throw new RequestError(400, "El evento incluye campos no permitidos.");
  }
  if (!isText(body.visitId) || !UUID_PATTERN.test(body.visitId)) {
    throw invalidField("visitId");
  }
  const event = { type: body.type, visitId: body.visitId, occurredAt: validateIsoDate(body.occurredAt, "occurredAt", now) };

  EVENT_FIELDS[body.type].forEach((field) => {
    const value = body[field];
    if (field === "tab") {
      if (!TABS.includes(value)) throw invalidField(field);
      if (body.type === "filter_changed" && !has(FILTER_VALUES, value)) throw invalidField(field);
    } else if (field === "filter") {
      if (!isText(value) || !has(FILTER_VALUES[body.tab], value)) throw invalidField(field);
    } else if (field === "clientId" || field === "recommendationId") {
      validateId(value, field);
    } else if (field === "value") {
      let list = body.type === "cost_rated" ? RATINGS : CLASSIFICATIONS;
      if (body.type === "filter_changed") list = FILTER_VALUES[body.tab][body.filter];
      if (!list.includes(value)) throw invalidField(field);
    } else if (field === "fields") {
      const valid = Array.isArray(value) && value.length <= ASSUMPTION_KEYS.length
        && value.every((key) => ASSUMPTION_KEYS.includes(key));
      if (!valid) throw invalidField(field);
    }
    event[field] = field === "fields" ? [...value] : value;
  });
  return event;
}
