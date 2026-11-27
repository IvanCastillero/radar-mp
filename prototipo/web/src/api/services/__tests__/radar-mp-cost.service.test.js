import { beforeEach, describe, expect, it } from "vitest";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import {
  exportCostSummary,
  getClients,
  getCostAssumptions,
  getCostEstimates,
  getCostSummary,
  getRecommendations,
  saveCostAdjustment,
  saveCostRating,
} from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import { RISK_CATEGORY_KEYS } from "helpers/radar-mp/calculate-cost.js";

const COST_HEADER = "row_type,client,recommendation_id,position,priority,risk_category,rating,reason,adjustments,client_cost_low,client_cost_central,client_cost_high,gbm_cost_low,gbm_cost_central,gbm_cost_high,action_low,action_central,action_high,balance,balance_ratio,high_rated,high_total,credible_would_use,credible_would_use_percentage,credible_would_not_use,not_credible,adjusted_count";
const INVALID_DATASET = "El archivo de propuestas no tiene el formato esperado.";
const REASON = "El cliente no pagaría eso por hora";

function cloneDemo() {
  return JSON.parse(JSON.stringify(demo));
}

function readBytes(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
}

async function readCsv(blob) {
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(await readBytes(blob));
}

// Los campos de prueba no llevan comas ni comillas; basta con separar por «","».
const parseLine = (line) => line.slice(1, -1).split('","');

async function rowOf(clientId, id) {
  const { recommendations } = await getCostEstimates(clientId);
  return recommendations.find((item) => item.id === id);
}

async function expectRejection(promise, status, apiMessage) {
  let error;
  try {
    await promise;
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeDefined();
  expect(error.status).toBe(status);
  if (apiMessage) {
    expect(error.apiMessage).toBe(apiMessage);
  }
  return error;
}

function tableAssumptionsOf(row) {
  return JSON.parse(JSON.stringify(row.tableAssumptions));
}

beforeEach(() => {
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
});

describe("getCostEstimates", () => {
  it("TC-F1-56: mismo orden y posición que Propuestas, con el cálculo de r01", async () => {
    const { recommendations: proposals } = await getRecommendations("c1");
    const result = await getCostEstimates("c1");

    expect(result.clientName).toBe("Cliente Alfa");
    expect(result.hourlyCost).toEqual([400, 1200]);
    expect(result.recommendations.map((row) => [row.id, row.position]))
      .toEqual(proposals.map((item) => [item.id, item.position]));

    const r01 = result.recommendations.find((row) => row.id === "r01");
    expect(r01.riskCategory).toBe("unsupported_product");
    expect(r01.categoryLabel).toBe("Producto fuera de soporte");
    expect(r01.categorySource).toBe("dataset");
    expect(r01.notApplicable).toBe(false);
    expect(r01.estimate.clientCost).toEqual({ low: 160, central: 1480, high: 4920 });
    expect(r01.estimate.actionCost).toEqual({ low: 800, central: 3180, high: 5800 });
    expect(r01.estimate.balance.kind).toBe("actionHigher");
    expect(r01.adjustedFields).toEqual([]);
    expect(r01.rating).toBe("pending");
  });

  it("TC-F1-57: sin costo por hora del cliente calcula solo GBM", async () => {
    const result = await getCostEstimates("c2");
    const r06 = result.recommendations.find((row) => row.id === "r06");

    expect(result.hourlyCost).toBeNull();
    expect(r06.assumptions.hourlyCost).toBeNull();
    expect(r06.estimate.clientCost).toBeNull();
    expect(r06.estimate.gbmCost).toEqual({ low: 27, central: 121, high: 312 });
    expect(r06.estimate.balance).toEqual({ kind: "clientCostMissing", ratio: null });
  });

  it("TC-F1-58: cliente inexistente da 404", async () => {
    await expectRejection(getCostEstimates("no-existe"), 404, "El cliente no existe.");
  });

  it("TC-F1-58: escenarios error y vacío", async () => {
    resetMockStore({ latencyMs: 0, scenario: "error", datasetName: "demo" });
    await expectRejection(getCostEstimates("c1"), 500);
    await expectRejection(getCostAssumptions(), 500);

    resetMockStore({ latencyMs: 0, scenario: "empty", datasetName: "demo" });
    expect((await getCostEstimates("c1")).recommendations).toEqual([]);
  });

  it("TC-F1-58: la tabla de supuestos sale en orden y marcada como provisional", async () => {
    const table = await getCostAssumptions();

    expect(table.isProvisional).toBe(true);
    expect(table.categories.map((category) => category.key)).toEqual(RISK_CATEGORY_KEYS);
    expect(table.categories[0].probability).toEqual([10, 30]);
    expect(table.globals).toEqual({ offHoursRate: [45, 65], actionRate: [50, 70] });
  });

  it("TC-F1-59: deduce la categoría de priorityReason y no inventa una cuando no puede", async () => {
    const dataset = cloneDemo();
    const r04 = dataset.recommendations.find((item) => item.id === "r04");
    const r03 = dataset.recommendations.find((item) => item.id === "r03");
    delete r04.riskCategory;
    delete r03.riskCategory;
    r03.priorityReason = "Algo nuevo";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const deduced = await rowOf("c1", "r04");
    expect(deduced.riskCategory).toBe("open_ticket");
    expect(deduced.categorySource).toBe("priorityReason");

    const unknown = await rowOf("c1", "r03");
    expect(unknown.riskCategory).toBeNull();
    expect(unknown.estimate).toBeNull();
    expect(unknown.assumptions).toBeNull();

    const inherited = cloneDemo();
    const r05 = inherited.recommendations.find((item) => item.id === "r05");
    delete r05.riskCategory;
    r05.priorityReason = "constructor";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset: inherited });
    expect((await rowOf("c1", "r05")).riskCategory).toBeNull();
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const anyAssumptions = tableAssumptionsOf(deduced);
    await expectRejection(saveCostAdjustment("r03", anyAssumptions), 409, "Esta propuesta no tiene categoría y no se puede ajustar.");
    await expectRejection(saveCostRating("r03", { rating: "credibleWouldUse" }), 409, "Esta propuesta no tiene categoría y no se puede calificar.");
  });

  it("TC-F1-59: una mejora no se calcula ni se ajusta ni se califica", async () => {
    const r05 = await rowOf("c1", "r05");

    expect(r05.riskCategory).toBe("improvement");
    expect(r05.notApplicable).toBe(true);
    expect(r05.estimate).toBeNull();
    expect(r05.tableAssumptions).not.toBeNull();
    await expectRejection(saveCostAdjustment("r05", tableAssumptionsOf(r05)), 409, "Esta propuesta es una mejora y no tiene costo que ajustar.");
    await expectRejection(saveCostRating("r05", { rating: "credibleWouldUse" }), 409, "Esta propuesta es una mejora y no tiene costo que calificar.");
  });

  it("TC-F1-61: demo sin tabla de supuestos falla con el mensaje general y el detalle aparte", async () => {
    const dataset = cloneDemo();
    delete dataset.costAssumptions;
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset, requireCostAssumptions: true });

    const error = await expectRejection(getClients(), 500, INVALID_DATASET);
    expect(error.details).toContain("costAssumptions");
    expect(error.apiMessage).not.toContain("costAssumptions");
  });

  it("TC-F1-61: un session.json sin tabla usa la de demo.json", async () => {
    const dataset = cloneDemo();
    delete dataset.costAssumptions;
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    expect((await rowOf("c1", "r01")).estimate.clientCost).toEqual({ low: 160, central: 1480, high: 4920 });
  });
});

describe("saveCostAdjustment", () => {
  it("TC-F1-62: guarda solo lo que difiere de la tabla y lo borra al volver a la tabla", async () => {
    const original = await rowOf("c1", "r01");
    const changed = { ...tableAssumptionsOf(original), downtimeHours: [2, 8] };

    const updated = await saveCostAdjustment("r01", changed);
    expect(updated.adjustedFields).toEqual(["downtimeHours"]);
    // Cliente bajo 10 × 2 × 400 / 100 = 80; central 20 × (5 × 800 + 1000) / 100 = 1000;
    // alto 30 × (8 × 1200 + 2000) / 100 = 3480.
    expect(updated.estimate.clientCost).toEqual({ low: 80, central: 1000, high: 3480 });
    expect((await rowOf("c1", "r01")).adjustedFields).toEqual(["downtimeHours"]);

    const reset = await saveCostAdjustment("r01", tableAssumptionsOf(original));
    expect(reset.adjustedFields).toEqual([]);
    expect(reset.estimate).toEqual(original.estimate);
  });

  it("TC-F1-62: completar el costo por hora que falta cuenta como ajuste", async () => {
    const original = await rowOf("c2", "r06");
    const updated = await saveCostAdjustment("r06", { ...tableAssumptionsOf(original), hourlyCost: [100, 100] });

    expect(updated.adjustedFields).toEqual(["hourlyCost"]);
    expect(updated.estimate.clientCostMissing).toBe(false);
  });

  it("TC-F1-63: rechaza supuestos no válidos sin tocar el ajuste anterior", async () => {
    const original = await rowOf("c1", "r01");
    await saveCostAdjustment("r01", { ...tableAssumptionsOf(original), downtimeHours: [2, 8] });

    const error = await expectRejection(
      saveCostAdjustment("r01", { ...tableAssumptionsOf(original), actionHours: [20, 10] }),
      400,
      "Los supuestos no son válidos.",
    );
    expect(error.details).toContain("actionHours");
    expect((await rowOf("c1", "r01")).assumptions.downtimeHours).toEqual([2, 8]);

    await expectRejection(saveCostAdjustment("no-existe", tableAssumptionsOf(original)), 404);
  });
});

describe("saveCostRating", () => {
  it("TC-F1-64: valida la calificación y el motivo", async () => {
    const positive = await saveCostRating("r01", { rating: "credibleWouldUse", reason: "se descarta" });
    expect(positive.rating).toBe("credibleWouldUse");
    expect(positive.reason).toBeNull();

    await expectRejection(
      saveCostRating("r02", { rating: "notCredible", reason: "123456789" }),
      400,
      "El motivo debe tener entre 10 y 300 caracteres.",
    );
    await expectRejection(saveCostRating("r02", { rating: "notCredible", reason: "   12345678   " }), 400);

    const negative = await saveCostRating("r02", { rating: "notCredible", reason: "  1234567890  " });
    expect(negative.reason).toBe("1234567890");

    const cleared = await saveCostRating("r01", { rating: "pending" });
    expect(cleared.rating).toBe("pending");

    await expectRejection(saveCostRating("r01", { rating: "maybe" }), 400, "La calificación no es válida.");
  });
});

async function rateDemoSession() {
  await saveCostRating("r01", { rating: "credibleWouldUse" });
  await saveCostRating("r02", { rating: "notCredible", reason: REASON });
  await saveCostRating("r06", { rating: "credibleWouldUse" });
  await saveCostRating("r03", { rating: "credibleWouldUse" });
  const r04 = await rowOf("c1", "r04");
  await saveCostAdjustment("r04", { ...tableAssumptionsOf(r04), downtimeHours: [0, 1] });
}

describe("getCostSummary", () => {
  it("TC-F1-65: cuenta solo las altas calificadas y calcula el total sobre la suma", async () => {
    await rateDemoSession();

    const { clients, total } = await getCostSummary();
    const byName = Object.fromEntries(clients.map((row) => [row.clientName, row]));

    expect(clients.map((row) => row.clientName)).toEqual(["Cliente Alfa", "Cliente Beta", "Cliente Gamma"]);
    expect(byName["Cliente Alfa"]).toMatchObject({
      highRatedCount: 2, highTotalCount: 2, credibleWouldUseCount: 1, credibleWouldUsePercentage: 50,
      credibleWouldNotUseCount: 0, notCredibleCount: 1, adjustedCount: 1,
    });
    expect(byName["Cliente Beta"]).toMatchObject({ highRatedCount: 1, highTotalCount: 1, credibleWouldUsePercentage: 100 });
    expect(byName["Cliente Gamma"]).toMatchObject({ highRatedCount: 0, highTotalCount: 0, credibleWouldUsePercentage: null });
    expect(total).toMatchObject({
      clientId: null, clientName: null, highRatedCount: 3, highTotalCount: 3,
      credibleWouldUseCount: 2, credibleWouldUsePercentage: 67, adjustedCount: 1,
    });
  });
});

describe("exportCostSummary", () => {
  it("TC-F1-66: encabezado, filas summary, total y detail, y nombre del archivo", async () => {
    await rateDemoSession();

    const { fileName, blob } = await exportCostSummary();
    const bytes = await readBytes(blob);
    const lines = (await readCsv(blob)).split("\r\n");

    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(fileName).toMatch(/^radar-mp-costo-\d{4}-\d{2}-\d{2}-\d{4}\.csv$/);
    expect(lines[0].replace(/^﻿/, "")).toBe(COST_HEADER);
    expect(lines.slice(1, -1).map((line) => parseLine(line)[0]))
      .toEqual(["summary", "summary", "summary", "total", "detail", "detail", "detail", "detail", "detail"]);
    expect(lines[lines.length - 1]).toBe("");

    const details = Object.fromEntries(lines.slice(5, -1).map((line) => {
      const fields = parseLine(line);
      return [fields[2], fields];
    }));
    expect(Object.keys(details)).toEqual(["r02", "r01", "r03", "r04", "r06"]);
    expect(details.r04[8]).toBe("downtimeHours=0-1");
    expect(details.r04[6]).toBe("pending");
    expect(details.r02[7]).toBe(REASON);
    expect(details.r01.slice(9, 20)).toEqual([
      "160", "1480", "4920", "27", "121", "312", "800", "3180", "5800", "actionHigher", "0.47",
    ]);
    expect(details.r06.slice(9, 12)).toEqual(["", "", ""]);
    expect(details.r06[18]).toBe("clientCostMissing");
    expect(details.r06[19]).toBe("");

    const totalFields = parseLine(lines[4]);
    expect(totalFields).toHaveLength(27);
    expect(totalFields.slice(20)).toEqual(["3", "3", "2", "67", "0", "1", "1"]);
  });

  it("TC-F1-67: neutraliza fórmulas y escapa comillas en el motivo", async () => {
    const cases = [
      ["r01", '=SUMA(A1), con "comillas"', `"'=SUMA(A1), con ""comillas"""`],
      ["r02", "+1 no me convence", `"'+1 no me convence"`],
      ["r06", "@usuario no aplica", `"'@usuario no aplica"`],
      ["r03", "\tcon tabulador al inicio", `"'\tcon tabulador al inicio"`],
    ];
    // El service recorta el motivo; el tabulador del inicio se pierde con trim y no llega al CSV.
    for (const [id, reason] of cases) {
      // eslint-disable-next-line no-await-in-loop
      await saveCostRating(id, { rating: "notCredible", reason });
    }

    const text = await readCsv((await exportCostSummary()).blob);

    expect(text).toContain(cases[0][2]);
    expect(text).toContain(cases[1][2]);
    expect(text).toContain(cases[2][2]);
    expect(text).toContain('"con tabulador al inicio"');
  });
});
