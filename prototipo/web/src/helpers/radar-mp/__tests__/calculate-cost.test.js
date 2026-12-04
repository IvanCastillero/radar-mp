import { describe, expect, it } from "vitest";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import {
  ASSUMPTION_ERRORS,
  BALANCES,
  RISK_CATEGORY_KEYS,
  calculateCost,
  formatApproxPercent,
  formatApproxUsd,
  formatScenarioUsd,
  formatPair,
  formatRatio,
  formatUsd,
  formatUsdRange,
  validateAssumptions,
} from "helpers/radar-mp/calculate-cost.js";

const { globals, categories } = demo.costAssumptions;

function assumptionsFor(category, hourlyCost) {
  const c = categories[category];
  return {
    probability: c.probability,
    downtimeHours: c.downtimeHours,
    hourlyCost,
    otherCosts: c.otherCosts,
    offHoursHours: c.offHoursHours,
    offHoursRate: globals.offHoursRate,
    actionHours: c.actionHours,
    actionRate: globals.actionRate,
    equipmentCost: c.equipmentCost,
  };
}

// Tabla de la sección C4.1 de proto/03-spec.md (versión 4): [cliente, GBM, actuar] como
// bajo – central – alto, cociente, balance y balance con costo por hora 300 – 900.
// Calculada a mano con la fórmula, no con el código.
const EXPECTED = {
  unsupported_product: [[160, 1480, 4920], [27, 121, 312], [800, 3180, 5800], 0.47, "actionHigher", "actionHigher"],
  recurring_failure: [[320, 1898, 5390], [72, 242, 546], [400, 1460, 2680], 1.3, "noActionHigher", "similar"],
  data_loss: [[210, 2288, 7760], [18, 110, 312], [400, 1960, 3680], 1.17, "similar", "similar"],
  no_redundancy: [[160, 1663, 5550], [27, 106, 260], [1400, 3720, 6120], 0.45, "actionHigher", "actionHigher"],
  repeated_finding: [[160, 1275, 4040], [36, 116, 260], [200, 850, 1620], 1.5, "noActionHigher", "similar"],
  capacity_limit: [[120, 1013, 3180], [27, 99, 234], [200, 1480, 2840], 0.68, "actionHigher", "actionHigher"],
  upcoming_expiration: [[200, 2870, 9540], [45, 193, 468], [600, 1990, 3420], 1.44, "noActionHigher", "similar"],
  open_ticket: [[0, 160, 720], [5, 28, 78], [100, 300, 560], 0.53, "actionHigher", "actionHigher"],
  confirmed_by_incident: [[240, 1380, 3850], [27, 110, 260], [200, 730, 1340], 1.89, "noActionHigher", "noActionHigher"],
  pm_finding: [[0, 231, 1060], [2, 17, 52], [100, 550, 1060], 0.42, "actionHigher", "actionHigher"],
  improvement: [[0, 10, 60], [0, 1, 7], [100, 300, 560], 0.03, "actionHigher", "actionHigher"],
};

const triple = ([low, central, high]) => ({ low, central, high });

describe("calculateCost", () => {
  it("cubre las 11 categorías de la tabla", () => {
    expect(Object.keys(EXPECTED)).toEqual(RISK_CATEGORY_KEYS);
  });

  it.each(RISK_CATEGORY_KEYS)("TC-F1-50: %s con costo por hora 400 – 1,200", (category) => {
    const [client, gbm, action, ratio, balance] = EXPECTED[category];

    const result = calculateCost(assumptionsFor(category, [400, 1200]));

    expect(result.clientCost).toEqual(triple(client));
    expect(result.gbmCost).toEqual(triple(gbm));
    expect(result.actionCost).toEqual(triple(action));
    expect(result.balance.kind).toBe(balance);
    expect(Number(result.balance.ratio.toFixed(2))).toBe(ratio);
    expect(result.clientCostMissing).toBe(false);
  });

  it.each(RISK_CATEGORY_KEYS)("TC-F1-50: %s con costo por hora 300 – 900", (category) => {
    const balanceWithLowerCost = EXPECTED[category][5];

    expect(calculateCost(assumptionsFor(category, [300, 900])).balance.kind).toBe(balanceWithLowerCost);
  });

  it.each(RISK_CATEGORY_KEYS)("TC-F1-51: %s sin costo por hora del cliente", (category) => {
    const [, gbm, action] = EXPECTED[category];

    const result = calculateCost(assumptionsFor(category, null));

    expect(result.clientCost).toBeNull();
    expect(result.clientCostMissing).toBe(true);
    expect(result.gbmCost).toEqual(triple(gbm));
    expect(result.actionCost).toEqual(triple(action));
    expect(result.balance).toEqual({ kind: BALANCES.CLIENT_COST_MISSING, ratio: null });
    expect(result).not.toHaveProperty("noActionCost");
    expect(result).not.toHaveProperty("comparison");
  });

  it("TC-F1-52: redondea la mitad hacia arriba en el rango y en el valor central", () => {
    // 10 × 1 × 45 / 100 = 4.5 → 5
    expect(calculateCost(assumptionsFor("open_ticket", [400, 1200])).gbmCost.low).toBe(5);
    // 5 × 2 × 65 / 100 = 6.5 → 7
    expect(calculateCost(assumptionsFor("improvement", [400, 1200])).gbmCost.high).toBe(7);
    // 5 × 1 × 45 / 100 = 2.25 → 2
    expect(calculateCost(assumptionsFor("pm_finding", [400, 1200])).gbmCost.low).toBe(2);
    // 17.5 × (10 × 800 + 1,500) / 100 = 1,662.5 → 1,663
    expect(calculateCost(assumptionsFor("no_redundancy", [400, 1200])).clientCost.central).toBe(1663);
    // 45 × (2.5 × 800 + 250) / 100 = 1,012.5 → 1,013
    expect(calculateCost(assumptionsFor("capacity_limit", [400, 1200])).clientCost.central).toBe(1013);
  });

  describe("TC-F1-53: balance", () => {
    // Cliente: 100% × 10 h × hourlyCost; actuar: 1 h × 1,000 USD/h = 1,000.
    const base = (hourlyCost) => ({
      probability: [100, 100], downtimeHours: [10, 10], hourlyCost: [hourlyCost, hourlyCost], otherCosts: [0, 0],
      offHoursHours: [0, 0], offHoursRate: [0, 0], actionHours: [1, 1], actionRate: [1000, 1000], equipmentCost: [0, 0],
    });

    it.each([
      [125, "noActionHigher", 1.25],
      [80, "similar", 0.8],
      [79, "actionHigher", 0.79],
    ])("cliente %s × 10 contra actuar 1,000 da %s", (hourlyCost, kind, ratio) => {
      expect(calculateCost(base(hourlyCost)).balance).toEqual({ kind, ratio });
    });

    it("con actuar en 0 no divide: más que 0 da noActionHigher y los dos en 0 dan similar", () => {
      const free = { ...base(100), actionRate: [0, 0] };
      expect(calculateCost(free).balance).toEqual({ kind: "noActionHigher", ratio: null });
      expect(calculateCost({ ...free, probability: [0, 0] }).balance).toEqual({ kind: "similar", ratio: null });
    });
  });
});

describe("validateAssumptions", () => {
  const valid = () => assumptionsFor("unsupported_product", [400, 1200]);

  it("TC-F1-54: acepta los valores de la tabla", () => {
    expect(validateAssumptions(valid())).toEqual({ valid: true, errors: {} });
  });

  it.each([
    ["un campo vacío", { downtimeHours: [4, null] }, "downtimeHours", ASSUMPTION_ERRORS.missing],
    ["un negativo", { otherCosts: [-1, 10] }, "otherCosts", ASSUMPTION_ERRORS.negative],
    ["mínimo mayor que máximo", { actionHours: [20, 10] }, "actionHours", ASSUMPTION_ERRORS.minAboveMax],
    ["probabilidad 101", { probability: [10, 101] }, "probability", ASSUMPTION_ERRORS.probabilityRange],
    ["probabilidad -1", { probability: [-1, 30] }, "probability", ASSUMPTION_ERRORS.probabilityRange],
    ["costo por hora con un solo valor", { hourlyCost: [400, null] }, "hourlyCost", ASSUMPTION_ERRORS.missing],
  ])("TC-F1-54: rechaza %s con su mensaje", (_, change, key, message) => {
    const result = validateAssumptions({ ...valid(), ...change });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({ [key]: message });
  });

  it("TC-F1-54: acepta el costo por hora con los dos campos vacíos o null", () => {
    expect(validateAssumptions({ ...valid(), hourlyCost: [null, null] }).valid).toBe(true);
    expect(validateAssumptions({ ...valid(), hourlyCost: null }).valid).toBe(true);
  });
});

describe("TC-F1-147: desglose de la pérdida esperada (5.3)", () => {
  it.each([
    ["unsupported_product", [10, 20, 30], [1600, 7400, 16400]],
    ["recurring_failure", [40, 55, 70], [800, 3450, 7700]],
    ["data_loss", [5, 12.5, 20], [4200, 18300, 38800]],
  ])("%s: probabilidad e impacto si ocurre", (category, probability, impact) => {
    const { failure } = calculateCost(assumptionsFor(category, [400, 1200]));

    expect(failure.probability).toEqual(triple(probability));
    expect(failure.impact).toEqual(triple(impact));
  });

  it.each(RISK_CATEGORY_KEYS)("%s: probabilidad × impacto da la pérdida esperada a 1 USD o menos", (category) => {
    const { failure, clientCost } = calculateCost(assumptionsFor(category, [400, 1200]));

    const product = Math.round((failure.probability.central * failure.impact.central) / 100);
    expect(Math.abs(product - clientCost.central)).toBeLessThanOrEqual(1);
  });

  it("sin costo por hora no hay impacto, pero sí probabilidad", () => {
    const { failure } = calculateCost(assumptionsFor("unsupported_product", null));

    expect(failure.impact).toBeNull();
    expect(failure.probability).toEqual(triple([10, 20, 30]));
  });
});

describe("formatos", () => {
  it("TC-F1-55: montos, valor aproximado, rango en palabras, cociente y pares con unidad", () => {
    expect(formatUsd(5232)).toBe("5,232 USD");
    expect(formatUsdRange({ low: 187, high: 5232 })).toBe("187 – 5,232 USD");
    expect([1480, 1663, 850, 99, 0, 10008].map(formatApproxUsd)).toEqual([
      "≈ 1,500 USD", "≈ 1,700 USD", "≈ 850 USD", "≈ 99 USD", "≈ 0 USD", "≈ 10,000 USD",
    ]);
    expect(formatScenarioUsd({ low: 160, high: 4920 })).toBe("Escenario bajo: 160 USD · alto: 4,920 USD");
    expect([20, 12.5, 55].map(formatApproxPercent)).toEqual(["≈ 20 %", "≈ 12.5 %", "≈ 55 %"]);
    expect([1.2963, 1.89, 12.4].map(formatRatio)).toEqual(["1.3", "1.9", "12"]);
    expect(formatPair([4, 12], "h")).toBe("4 – 12 h");
    expect(formatPair([10, 30], "%")).toBe("10 – 30 %");
    expect(formatPair([0, 2000], "USD")).toBe("0 – 2,000 USD");
    expect(formatPair([400, 1200])).toBe("400 – 1,200");
  });
});
