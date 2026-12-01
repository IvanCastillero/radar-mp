// Cálculo del costo de no actuar (proto/03-spec.md, sección C4.1, versión 4). Funciones puras, sin
// imports ni estado: las usan el service (lista) y el panel de ajuste (recálculo en pantalla).

/** Categorías de riesgo de la tabla de supuestos, en el orden de la tabla. */
export const RISK_CATEGORY_KEYS = [
  "unsupported_product",
  "recurring_failure",
  "data_loss",
  "no_redundancy",
  "repeated_finding",
  "capacity_limit",
  "upcoming_expiration",
  "open_ticket",
  "confirmed_by_incident",
  "pm_finding",
  "improvement",
];

/** Supuestos de una categoría en la tabla (sin las tarifas generales ni el costo por hora). */
export const CATEGORY_ASSUMPTION_KEYS = [
  "probability", "downtimeHours", "otherCosts", "offHoursHours", "actionHours", "equipmentCost",
];

/** Los nueve supuestos de una propuesta, en el orden del panel de ajuste. */
export const ASSUMPTION_KEYS = [
  "probability",
  "downtimeHours",
  "hourlyCost",
  "otherCosts",
  "offHoursHours",
  "offHoursRate",
  "actionHours",
  "actionRate",
  "equipmentCost",
];

/** Categorías que no se calculan ni se califican (D-C19): una mejora no tiene una falla que costear. */
export const NOT_CALCULATED_CATEGORIES = ["improvement"];

/** Balance entre el costo para el cliente si no se actúa y el costo de actuar (D-C18). */
export const BALANCES = {
  NO_ACTION_HIGHER: "noActionHigher",
  SIMILAR: "similar",
  ACTION_HIGHER: "actionHigher",
  CLIENT_COST_MISSING: "clientCostMissing",
};

/** Umbrales del cociente: desde 1.25 no actuar cuesta más; por debajo de 0.8 actuar cuesta más. */
export const BALANCE_THRESHOLDS = { noActionHigher: 1.25, actionHigher: 0.8 };

/** Mensajes de validación (proto/02-diseno.md, sección 5). */
export const ASSUMPTION_ERRORS = {
  missing: "Escriba el mínimo y el máximo.",
  negative: "Los valores no pueden ser negativos.",
  minAboveMax: "El mínimo no puede ser mayor que el máximo.",
  probabilityRange: "La probabilidad debe estar entre 0 y 100%.",
};

const isEmpty = (value) => value === null || value === undefined || value === "";
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

// Se multiplica antes de dividir para que 4.5 o 6.5 lleguen exactos al redondeo (D-C11).
const expected = (probabilityPercent, impact) => Math.round((probabilityPercent * impact) / 100);

const midpoint = (pair) => (pair[0] + pair[1]) / 2;

/**
 * Balance a partir de los valores centrales del cliente y de actuar (D-C18).
 * @param {number|null} clientCentral null si falta el costo por hora del cliente.
 * @param {number} actionCentral
 * @returns {{ kind: string, ratio: (number|null) }}
 */
export function getBalance(clientCentral, actionCentral) {
  if (clientCentral === null) {
    return { kind: BALANCES.CLIENT_COST_MISSING, ratio: null };
  }
  if (actionCentral === 0) {
    return { kind: clientCentral > 0 ? BALANCES.NO_ACTION_HIGHER : BALANCES.SIMILAR, ratio: null };
  }
  const ratio = clientCentral / actionCentral;
  if (ratio >= BALANCE_THRESHOLDS.noActionHigher) {
    return { kind: BALANCES.NO_ACTION_HIGHER, ratio };
  }
  if (ratio >= BALANCE_THRESHOLDS.actionHigher) {
    return { kind: BALANCES.SIMILAR, ratio };
  }
  return { kind: BALANCES.ACTION_HIGHER, ratio };
}

/**
 * Calcula el costo para el cliente si no se actúa, el costo para GBM (horas extra, aparte)
 * y el costo de actuar, cada uno con su rango y su valor central, y el balance.
 * El rango bajo usa todos los mínimos y el alto, todos los máximos. El valor central usa el
 * punto medio de cada supuesto: es el valor esperado si cada supuesto es independiente (D-C16).
 * @param {Object<string, (number[]|null)>} assumptions Los nueve supuestos de ASSUMPTION_KEYS,
 *   cada uno [min, max], ya validados; hourlyCost puede ser null.
 * @returns {{ clientCost: ({low: number, central: number, high: number}|null),
 *   gbmCost: {low: number, central: number, high: number},
 *   actionCost: {low: number, central: number, high: number},
 *   balance: {kind: string, ratio: (number|null)},
 *   failure: { probability: {low: number, central: number, high: number},
 *     impact: ({low: number, central: number, high: number}|null) },
 *   clientCostMissing: boolean }}
 */
export function calculateCost(assumptions) {
  const a = assumptions;
  const clientCostMissing = a.hourlyCost === null || a.hourlyCost === undefined;
  // pick(pair) devuelve el mínimo, el máximo o el punto medio según la columna que se calcula.
  const compute = (pick) => ({
    // «Otros costos directos» va al costo del cliente mientras no se cierre PA-C07.
    client: clientCostMissing
      ? null
      : expected(pick(a.probability), pick(a.downtimeHours) * pick(a.hourlyCost) + pick(a.otherCosts)),
    gbm: expected(pick(a.probability), pick(a.offHoursHours) * pick(a.offHoursRate)),
    action: Math.round(pick(a.actionHours) * pick(a.actionRate) + pick(a.equipmentCost)),
  });
  const low = compute((pair) => pair[0]);
  const central = compute(midpoint);
  const high = compute((pair) => pair[1]);
  const triple = (key) => ({ low: low[key], central: central[key], high: high[key] });
  // Desglose de la pérdida esperada (D-C24): probabilidad de la falla y lo que le costaría al
  // cliente si ocurre. La pérdida esperada es su producto, salvo el redondeo.
  const impactAt = (pick) => pick(a.downtimeHours) * pick(a.hourlyCost) + pick(a.otherCosts);
  const failure = {
    probability: { low: a.probability[0], central: midpoint(a.probability), high: a.probability[1] },
    impact: clientCostMissing ? null : {
      low: impactAt((pair) => pair[0]),
      central: Math.round(impactAt(midpoint)),
      high: impactAt((pair) => pair[1]),
    },
  };
  return {
    clientCost: clientCostMissing ? null : triple("client"),
    gbmCost: triple("gbm"),
    actionCost: triple("action"),
    balance: getBalance(central.client, central.action),
    failure,
    clientCostMissing,
  };
}

function validatePair(key, pair) {
  if (!Array.isArray(pair) || pair.length !== 2 || isEmpty(pair[0]) || isEmpty(pair[1])) {
    return ASSUMPTION_ERRORS.missing;
  }
  const [min, max] = pair;
  if (!isNumber(min) || !isNumber(max)) {
    return ASSUMPTION_ERRORS.missing;
  }
  if (key === "probability" && (min < 0 || max > 100)) {
    return ASSUMPTION_ERRORS.probabilityRange;
  }
  if (min < 0 || max < 0) {
    return ASSUMPTION_ERRORS.negative;
  }
  if (min > max) {
    return ASSUMPTION_ERRORS.minAboveMax;
  }
  return null;
}

/**
 * Valida los nueve supuestos de una propuesta. hourlyCost con los dos valores vacíos
 * (o null) es válido: significa que no hay dato del cliente.
 * @param {Object<string, *>} assumptions
 * @returns {{ valid: boolean, errors: Object<string, string> }} Un mensaje por supuesto inválido.
 */
export function validateAssumptions(assumptions) {
  const errors = {};
  ASSUMPTION_KEYS.forEach((key) => {
    const pair = assumptions ? assumptions[key] : undefined;
    const hourlyCostIsBlank = key === "hourlyCost"
      && (pair === null || (Array.isArray(pair) && isEmpty(pair[0]) && isEmpty(pair[1])));
    if (hourlyCostIsBlank) {
      return;
    }
    const message = validatePair(key, pair);
    if (message) {
      errors[key] = message;
    }
  });
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Deja hourlyCost en null cuando sus dos valores están vacíos.
 * @param {Object<string, *>} assumptions Supuestos ya validados.
 * @returns {Object<string, (number[]|null)>}
 */
export function normalizeAssumptions(assumptions) {
  const pair = assumptions.hourlyCost;
  const blank = pair === null || pair === undefined || (isEmpty(pair[0]) && isEmpty(pair[1]));
  return { ...assumptions, hourlyCost: blank ? null : pair };
}

/**
 * Monto entero en dólares con separador de miles.
 * @param {number} amount
 * @returns {string} Por ejemplo "5,232 USD".
 */
export function formatUsd(amount) {
  return `${Math.round(amount).toLocaleString("en-US")} USD`;
}

/**
 * Rango de montos en dólares.
 * @param {{ low: number, high: number }} range
 * @returns {string} Por ejemplo "187 – 5,232 USD".
 */
export function formatUsdRange({ low, high }) {
  return `${Math.round(low).toLocaleString("en-US")} – ${formatUsd(high)}`;
}

/**
 * Valor central aproximado: dos cifras significativas desde 100 y exacto por debajo (D-C20).
 * @param {number} amount
 * @returns {string} Por ejemplo "≈ 1,500 USD" para 1480.
 */
export function formatApproxUsd(amount) {
  const value = Math.round(amount);
  if (value < 100) {
    return `≈ ${formatUsd(value)}`;
  }
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return `≈ ${formatUsd(Math.round(value / step) * step)}`;
}

/**
 * Rango como escenarios, para el texto pequeño bajo el valor central (D-C25).
 * @param {{ low: number, high: number }} range
 * @returns {string} Por ejemplo "Escenario bajo: 160 USD · alto: 4,920 USD".
 */
export function formatScenarioUsd({ low, high }) {
  return `Escenario bajo: ${formatUsd(low)} · alto: ${formatUsd(high)}`;
}

/**
 * Probabilidad aproximada: entera si lo es; si no, con un decimal.
 * @param {number} percent
 * @returns {string} Por ejemplo "≈ 20 %" o "≈ 12.5 %".
 */
export function formatApproxPercent(percent) {
  const text = Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
  return `≈ ${text} %`;
}

/**
 * Cociente del balance: un decimal por debajo de 10 y entero desde 10.
 * @param {number} ratio
 * @returns {string} Por ejemplo "1.3".
 */
export function formatRatio(ratio) {
  return ratio < 10 ? ratio.toFixed(1) : String(Math.round(ratio));
}

/**
 * Par de números como texto, con su unidad si se indica.
 * @param {number[]} pair
 * @param {string} [unit] Por ejemplo "h", "%", "USD" o "USD/h".
 * @returns {string} Por ejemplo "4 – 12 h" o "400 – 1,200".
 */
export function formatPair(pair, unit) {
  const text = `${pair[0].toLocaleString("en-US")} – ${pair[1].toLocaleString("en-US")}`;
  return unit ? `${text} ${unit}` : text;
}
