import { validateDataset } from "api/mocks/radar-mp/validate-dataset.js";

// Datos simulados del prototipo. Solo el service de Radar MP importa este archivo.

// session.json (GBM Sensitivo, generado con los skills de Claude, fuera de git) solo se
// enlaza cuando VITE_RADAR_DATASET=session. Vite reemplaza la variable al compilar,
// así que con "demo" la rama queda muerta y el build no incluye los datos de la muestra.
// El glob no falla si el archivo no existe.
const SESSION_LOADERS =
  import.meta.env.VITE_RADAR_DATASET === "session" ? import.meta.glob("./fixtures/session.json") : {};
// HTML compartible: un solo archivo con los datos ficticios dentro (fixtures/compartible.json, fuera de git).
const SHAREABLE_LOADERS =
  import.meta.env.VITE_RADAR_DATASET === "compartible" ? import.meta.glob("./fixtures/compartible.json") : {};
const DATASET_LOADERS = { ...import.meta.glob("./fixtures/demo.json"), ...SESSION_LOADERS, ...SHAREABLE_LOADERS };

const LATENCY_MS = 300;
const SEARCH_LATENCY_MS = 2000;
const SCENARIOS = ["normal", "loading", "empty", "error", "denied"];

/** Formato del código del SDL en `?sdl=` y en el nombre de los archivos de datasets/sdl (D-V02). */
export const SDL_CODE_PATTERN = /^[A-Z0-9]{10,12}$/;

/** Error de la capa simulada; el service lo traduce a ServiceError. */
export class MockStoreError extends Error {
  /** @param {number} status Código de estado HTTP simulado. */
  constructor(status) {
    super(`Error simulado ${status}`);
    this.name = "MockStoreError";
    this.status = status;
  }
}

/** El enlace del SDL no es válido: sin código, con otro formato o sin conjunto de datos (CA-V04). */
export class InvalidLinkError extends MockStoreError {
  constructor() {
    super(404);
    this.name = "InvalidLinkError";
  }
}

/**
 * Lee el escenario de demostración de una cadena de búsqueda.
 * @param {string} search Por ejemplo "?scenario=error".
 * @returns {string} Escenario válido; "normal" si falta o no se reconoce.
 */
export function readScenarioFromSearch(search) {
  const value = new URLSearchParams(search).get("scenario");
  return SCENARIOS.includes(value) ? value : "normal";
}

function createInitialConfig() {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return {
    latencyMs: LATENCY_MS,
    searchLatencyMs: SEARCH_LATENCY_MS,
    scenario: readScenarioFromSearch(search),
    datasetName: import.meta.env.VITE_RADAR_DATASET || "demo",
    // Cadena de búsqueda del modo sdl; si es null, se lee de la URL en cada consulta.
    search: null,
  };
}

// El escenario se lee una sola vez al cargar el módulo.
let config = createInitialConfig();
const datasetCache = new Map();

/** Clasificaciones de la sesión: id de recomendación → { classification, reason }. Solo en memoria. */
export const classifications = new Map();

/** Fecha de la última búsqueda por cliente (ISO). Reemplaza la del archivo. Solo en memoria. */
export const lastSearches = new Map();

/** Ajustes de supuestos: id de recomendación → supuestos que difieren de la tabla. Solo en memoria. */
export const costAdjustments = new Map();

/** Calificaciones del rango: id de recomendación → { rating, reason }. Solo en memoria. */
export const costRatings = new Map();

/**
 * Clientes en los que ya se pulsó «Buscar propuestas». Las propuestas con `pendingSearch: true` de
 * esos clientes se muestran; las de los demás quedan ocultas hasta su búsqueda. Solo en memoria.
 */
export const searchedClients = new Set();

/** Eventos de uso registrados sin backend (D-V07), en orden. Solo en memoria; las pruebas los consultan. */
export const trackedEvents = [];

// Carga única de las respuestas guardadas en el navegador (D-V61): una por «carga de página».
let localAnswersLoad = null;

/**
 * Ejecuta la carga de respuestas guardadas una sola vez por carga de página; las llamadas
 * simultáneas esperan la misma carga. Si falla, la próxima llamada la intenta de nuevo.
 * @param {function(): Promise<void>} load Carga que se ejecuta la primera vez.
 * @returns {Promise<void>} Resuelve cuando la carga termina.
 */
export function loadLocalAnswersOnce(load) {
  if (localAnswersLoad === null) {
    localAnswersLoad = load().catch((error) => {
      localAnswersLoad = null;
      throw error;
    });
  }
  return localAnswersLoad;
}

// Identificador de la visita: uno por carga de página (D-V07). Se crea al primer evento.
let visitId = null;

/** @returns {string} El visitId de esta carga, generado con crypto.randomUUID() la primera vez. */
export function getVisitId() {
  if (visitId === null) {
    visitId = crypto.randomUUID();
  }
  return visitId;
}

/** @returns {string} Modo de datos activo: demo, session o sdl. */
export function getDatasetMode() {
  return config.datasetName;
}

/**
 * Reinicia el estado para pruebas.
 * @param {{ latencyMs?: number, searchLatencyMs?: number, scenario?: string, datasetName?: string,
 *   search?: string, dataset?: object, requireCostAssumptions?: boolean }} [overrides] `search` fija la
 *   cadena de búsqueda del modo sdl (por ejemplo "?sdl=T4K2Q8M1ZP") en lugar de leer la URL. Las latencias son inyectables
 *   para no esperar en cada caso; `dataset` reemplaza el archivo (pasa igual por la validación);
 *   `requireCostAssumptions` exige la tabla de supuestos en el conjunto inyectado, como en demo.json.
 */
export function resetMockStore(overrides = {}) {
  config = { ...createInitialConfig(), ...overrides };
  classifications.clear();
  lastSearches.clear();
  costAdjustments.clear();
  costRatings.clear();
  searchedClients.clear();
  trackedEvents.length = 0;
  localAnswersLoad = null;
  // Simula una carga de página nueva: otro visitId.
  visitId = null;
  datasetCache.clear();
}

/** @returns {number} Latencia de la búsqueda simulada, en milisegundos. */
export function getSearchLatencyMs() {
  return config.searchLatencyMs;
}

/** @returns {string} Escenario activo. */
export function getScenario() {
  return config.scenario;
}

/**
 * Código del SDL del enlace actual, solo en modo sdl.
 * @returns {(string|null)} El código si cumple el formato; null en demo y session, o si falta o es inválido.
 */
export function getSdlCode() {
  if (config.datasetName !== "sdl") {
    return null;
  }
  const search = config.search === null ? window.location.search : config.search;
  const code = new URLSearchParams(search).get("sdl");
  return code !== null && SDL_CODE_PATTERN.test(code) ? code : null;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simula la latencia y el escenario de una operación.
 * @param {{ isRead?: boolean, latencyMs?: number }} [options] Las lecturas rechazan con 500 en el
 *   escenario "error". latencyMs reemplaza la latencia general (por ejemplo, la de la búsqueda).
 * @returns {Promise<void>} No resuelve nunca en el escenario "loading".
 * @throws {MockStoreError} Escenario "error" en lecturas.
 */
export async function simulateRequest({ isRead = true, latencyMs } = {}) {
  if (config.scenario === "loading") {
    return new Promise(() => {});
  }
  await wait(latencyMs === undefined ? config.latencyMs : latencyMs);
  if (isRead && config.scenario === "error") {
    throw new MockStoreError(500);
  }
  return undefined;
}

// Descarga el conjunto del código (D-V01). El formato se validó antes: un código manipulado
// nunca llega a armar la URL. Respuesta no ok, JSON ilegible o conjunto inválido: enlace no válido.
// Una falla de red es otra cosa (puede reintentarse): sube como error de carga.
async function fetchSdlDataset(code) {
  let response;
  try {
    response = await fetch(`/data/sdl/${code}.json`);
  } catch {
    throw new MockStoreError(500);
  }
  if (!response.ok) {
    throw new InvalidLinkError();
  }
  try {
    return validateDataset(await response.json(), { requireFictitious: true, requireCountry: true, requireSchemaVersion: 6 });
  } catch {
    throw new InvalidLinkError();
  }
}

async function readSdlDataset() {
  const code = getSdlCode();
  if (code === null) {
    throw new InvalidLinkError();
  }
  const key = `sdl:${code}`;
  if (!datasetCache.has(key)) {
    datasetCache.set(key, await fetchSdlDataset(code));
  }
  return datasetCache.get(key);
}

/**
 * Entrega el conjunto de datos activo; vacío en el escenario "empty".
 * @returns {Promise<object>} Conjunto con la forma de la sección 3.2 de la especificación.
 * @throws {MockStoreError} 500 si el conjunto pedido no existe.
 * @throws {InvalidLinkError} En modo sdl, si el enlace no es válido.
 * @throws {DatasetValidationError} Si el conjunto no cumple la sección 3.2.
 */
export async function readDataset() {
  if (config.datasetName === "sdl" && !config.dataset) {
    const sdlDataset = await readSdlDataset();
    return config.scenario === "empty" ? { ...sdlDataset, clients: [], recommendations: [] } : sdlDataset;
  }
  if (!config.dataset && !datasetCache.has(config.datasetName)) {
    const loader = DATASET_LOADERS[`./fixtures/${config.datasetName}.json`];
    if (!loader) {
      throw new MockStoreError(500);
    }
    const module = await loader();
    // Se valida al cargar: el archivo de la sesión lo produce un proceso externo.
    // demo.json es la tabla de supuestos por defecto (D-C05), así que debe traerla.
    const options = { requireCostAssumptions: config.datasetName === "demo" };
    datasetCache.set(config.datasetName, validateDataset(module.default, options));
  }
  const dataset = config.dataset
    ? validateDataset(config.dataset, { requireCostAssumptions: Boolean(config.requireCostAssumptions) })
    : datasetCache.get(config.datasetName);
  if (config.scenario === "empty") {
    return { ...dataset, clients: [], recommendations: [] };
  }
  return withoutPendingProposals(dataset);
}

// Oculta las propuestas pendientes de búsqueda de los clientes que todavía no se buscaron.
function withoutPendingProposals(dataset) {
  if (!dataset.recommendations.some((item) => item.pendingSearch === true)) {
    return dataset;
  }
  const recommendations = dataset.recommendations.filter(
    (item) => item.pendingSearch !== true || searchedClients.has(item.clientId),
  );
  return { ...dataset, recommendations };
}

/**
 * Marca el cliente como buscado y dice cuántas propuestas pendientes aparecen por eso.
 * @param {string} clientId Id del cliente.
 * @returns {Promise<number>} Propuestas reveladas en esta búsqueda; 0 si no tenía o ya se habían mostrado.
 */
export async function revealPendingProposals(clientId) {
  if (searchedClients.has(clientId)) {
    return 0;
  }
  const before = (await readDataset()).recommendations.length;
  searchedClients.add(clientId);
  return (await readDataset()).recommendations.length - before;
}

/**
 * Tabla de supuestos por defecto: la de demo.json (D-C05). La usa el service cuando el
 * conjunto activo (por ejemplo, un session.json de los skills) no trae la suya.
 * @returns {Promise<object>} costAssumptions de demo.json, ya validado.
 * @throws {DatasetValidationError} Si demo.json no la trae o no cumple la sección 3.2.
 */
export async function readDefaultCostAssumptions() {
  if (!datasetCache.has("demo")) {
    const module = await DATASET_LOADERS["./fixtures/demo.json"]();
    datasetCache.set("demo", validateDataset(module.default, { requireCostAssumptions: true }));
  }
  return datasetCache.get("demo").costAssumptions;
}
