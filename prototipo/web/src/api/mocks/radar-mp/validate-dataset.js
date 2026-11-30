// Import relativo a propósito: vite.config.js (build/fictitious-datasets.js) carga este archivo
// con Node, que no conoce los alias de src/.
import { CATEGORY_ASSUMPTION_KEYS, RISK_CATEGORY_KEYS } from "../../../helpers/radar-mp/calculate-cost.js";

// Validación del conjunto de datos (sección 3.2 de la especificación del v2 y de la
// calculadora). session.json lo produce un proceso externo, así que se revisa al cargarlo.

const PRIORITIES = ["high", "medium", "low"];
const SOURCE_TYPES = ["MP", "IN", "SR"];
const RISK_PREFIX = "Si no se actúa, ";
// D-V24: los ids viajan en las rutas del backend, así que se limita su formato.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
// D-V41: códigos ISO 3166-1 alfa-2. Debe coincidir con COUNTRIES de helpers.js y con la Lambda.
const COUNTRY_CODES = ["CR", "DO", "GT", "HN", "NI", "PA", "SV"];
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Error de validación. El campo que falla va solo en `details`; nunca se muestra en pantalla. */
export class DatasetValidationError extends Error {
  /** @param {string} details Ruta del campo y la regla que incumple. */
  constructor(details) {
    super("El conjunto de datos no tiene el formato esperado");
    this.name = "DatasetValidationError";
    this.details = details;
  }
}

function fail(path, rule) {
  throw new DatasetValidationError(`${path}: ${rule}`);
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim().length > 0;
const isIsoDate = (value) => isText(value) && !Number.isNaN(Date.parse(value));

function requireText(value, path) {
  if (!isText(value)) {
    fail(path, "debe ser un texto no vacío");
  }
}

function requireUniqueIds(items, listPath) {
  const seen = new Set();
  items.forEach((item, index) => {
    const path = `${listPath}[${index}].id`;
    if (!isObject(item)) {
      fail(`${listPath}[${index}]`, "debe ser un objeto");
    }
    requireText(item.id, path);
    if (!ID_PATTERN.test(item.id)) {
      fail(path, "debe tener de 1 a 40 caracteres: letras, números, guion o guion bajo");
    }
    if (seen.has(item.id)) {
      fail(path, "está repetido");
    }
    seen.add(item.id);
  });
  return seen;
}

function validateSource(source, path) {
  if (!isObject(source)) {
    fail(path, "debe ser un objeto");
  }
  if (!SOURCE_TYPES.includes(source.type)) {
    fail(`${path}.type`, "debe ser MP, IN o SR");
  }
  requireText(source.reference, `${path}.reference`);
  if (source.date !== null && !(typeof source.date === "string" && DATE_ONLY.test(source.date))) {
    fail(`${path}.date`, "debe ser aaaa-mm-dd o null");
  }
}

// Par [min, max] de números finitos, no negativos y con min <= max (sección 3.2 de la spec).
function validatePair(pair, path, maxValue) {
  const isPair = Array.isArray(pair) && pair.length === 2
    && pair.every((value) => typeof value === "number" && Number.isFinite(value));
  if (!isPair) {
    fail(path, "debe ser un par [min, max] de números");
  }
  if (pair[0] < 0 || pair[1] < 0) {
    fail(path, "no puede tener valores negativos");
  }
  if (pair[0] > pair[1]) {
    fail(path, "el mínimo no puede ser mayor que el máximo");
  }
  if (maxValue !== undefined && pair[1] > maxValue) {
    fail(path, `no puede superar ${maxValue}`);
  }
}

function validateCostAssumptions(costAssumptions) {
  if (!isObject(costAssumptions) || !isObject(costAssumptions.globals) || !isObject(costAssumptions.categories)) {
    fail("costAssumptions", "debe tener globals y categories");
  }
  validatePair(costAssumptions.globals.offHoursRate, "costAssumptions.globals.offHoursRate");
  validatePair(costAssumptions.globals.actionRate, "costAssumptions.globals.actionRate");
  Object.keys(costAssumptions.categories).forEach((key) => {
    const path = `costAssumptions.categories.${key}`;
    if (!RISK_CATEGORY_KEYS.includes(key)) {
      fail(path, "no es una categoría conocida");
    }
    const category = costAssumptions.categories[key];
    if (!isObject(category)) {
      fail(path, "debe ser un objeto");
    }
    requireText(category.label, `${path}.label`);
    CATEGORY_ASSUMPTION_KEYS.forEach((field) => {
      validatePair(category[field], `${path}.${field}`, field === "probability" ? 100 : undefined);
    });
  });
}

function validateRiskCategory(item, path, categoryKeys) {
  if (item.riskCategory === undefined) {
    return;
  }
  if (!RISK_CATEGORY_KEYS.includes(item.riskCategory) || (categoryKeys && !categoryKeys.includes(item.riskCategory))) {
    fail(`${path}.riskCategory`, "no es una categoría de la tabla de supuestos");
  }
}

function validateRecommendation(item, index, clientIds, categoryKeys) {
  const path = `recommendations[${index}]`;
  if (!clientIds.has(item.clientId)) {
    fail(`${path}.clientId`, "no existe en clients");
  }
  if (!PRIORITIES.includes(item.priority)) {
    fail(`${path}.priority`, "debe ser high, medium o low");
  }
  requireText(item.priorityReason, `${path}.priorityReason`);
  requireText(item.text, `${path}.text`);
  requireText(item.risk, `${path}.risk`);
  if (!item.risk.startsWith(RISK_PREFIX)) {
    fail(`${path}.risk`, `debe empezar con «${RISK_PREFIX}»`);
  }
  if (typeof item.isNew !== "boolean") {
    fail(`${path}.isNew`, "debe ser booleano");
  }
  if (!Array.isArray(item.sources) || item.sources.length === 0) {
    fail(`${path}.sources`, "debe tener al menos una fuente");
  }
  item.sources.forEach((source, sourceIndex) => validateSource(source, `${path}.sources[${sourceIndex}]`));
  validateRiskCategory(item, path, categoryKeys);
}

/**
 * Valida el conjunto de datos del sitio.
 * @param {object} dataset Conjunto con la forma de la sección 3.2 de la especificación.
 * @param {{ requireCostAssumptions?: boolean, requireFictitious?: boolean }} [options] demo.json debe
 *   traer la tabla de supuestos porque es la tabla por defecto (D-C05); session.json puede omitirla.
 *   `requireFictitious` exige `fictitious: true` (modo sdl y build, CA-V06); en demo y session es opcional.
 *   `requireCountry` exige `clients[].country` (modo sdl y build, D-V41); sin ella es opcional, pero si viene
 *   debe ser un código de la lista.
 * @returns {object} El mismo conjunto, si cumple.
 * @throws {DatasetValidationError} Si incumple una regla; el detalle va en `error.details`.
 */
export function validateDataset(dataset, { requireCostAssumptions = false, requireFictitious = false, requireCountry = false } = {}) {
  if (!isObject(dataset)) {
    fail("dataset", "debe ser un objeto");
  }
  // Estricto con `true`: el texto "true" o un número no cuentan como marca de dato ficticio.
  if (requireFictitious && dataset.fictitious !== true) {
    fail("fictitious", "debe ser true");
  }
  if (!isIsoDate(dataset.generatedAt)) {
    fail("generatedAt", "debe ser una fecha ISO 8601");
  }
  requireText(dataset.criterion, "criterion");
  if (!isObject(dataset.sdl)) {
    fail("sdl", "debe ser un objeto");
  }
  requireText(dataset.sdl.displayName, "sdl.displayName");
  if (!Array.isArray(dataset.clients) || !Array.isArray(dataset.recommendations)) {
    fail("clients/recommendations", "deben ser listas");
  }
  const clientIds = requireUniqueIds(dataset.clients, "clients");
  dataset.clients.forEach((client, index) => {
    const path = `clients[${index}]`;
    requireText(client.name, `${path}.name`);
    requireText(client.segment, `${path}.segment`);
    if (client.lastSearchAt !== null && !isIsoDate(client.lastSearchAt)) {
      fail(`${path}.lastSearchAt`, "debe ser una fecha ISO 8601 o null");
    }
    const hasCountry = client.country !== undefined && client.country !== null;
    if (hasCountry ? !COUNTRY_CODES.includes(client.country) : requireCountry) {
      fail(`${path}.country`, `debe ser un código de país: ${COUNTRY_CODES.join(", ")}`);
    }
    if (client.hourlyCost !== undefined && client.hourlyCost !== null) {
      validatePair(client.hourlyCost, `${path}.hourlyCost`);
    }
  });
  if (dataset.costAssumptions !== undefined) {
    validateCostAssumptions(dataset.costAssumptions);
  } else if (requireCostAssumptions) {
    fail("costAssumptions", "falta la tabla de supuestos");
  }
  const categoryKeys = dataset.costAssumptions ? Object.keys(dataset.costAssumptions.categories) : null;
  requireUniqueIds(dataset.recommendations, "recommendations");
  dataset.recommendations.forEach((item, index) => validateRecommendation(item, index, clientIds, categoryKeys));
  return dataset;
}
