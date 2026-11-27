import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportSessionSummary,
  getClients,
  getMe,
  getRecommendations,
  getSessionSummary,
  saveClassification,
  searchProposals,
} from "api/services/radar-mp.service.js";
import { readScenarioFromSearch, resetMockStore } from "api/mocks/radar-mp/mock-store.js";

const LOAD_ERROR = "No se pudo cargar la información. Intente de nuevo en unos minutos.";

function readBytes(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
}

async function readCsv(blob) {
  const bytes = await readBytes(blob);
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
}

beforeEach(() => {
  resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", datasetName: "demo" });
});

describe("getRecommendations", () => {
  it("TC-F1-12: ordena por prioridad, fuentes e id, con position desde 1 y sin tope", async () => {
    const { criterion, lastSearchAt, recommendations } = await getRecommendations("c1");

    expect(lastSearchAt).toBe("2026-11-04T13:00:00.000Z");
    expect(criterion).toMatch(/^Criterio de prioridad \(provisional\)/);
    expect(recommendations.map((item) => item.id)).toEqual(["r02", "r01", "r03", "r04", "r05"]);
    expect(recommendations.map((item) => item.position)).toEqual([1, 2, 3, 4, 5]);
    expect(recommendations.map((item) => item.priority)).toEqual(["high", "high", "medium", "medium", "low"]);
    expect(recommendations[0].classification).toBe("pending");
    expect(recommendations.filter((item) => item.isNew).map((item) => item.id)).toEqual(["r01", "r03", "r05"]);
  });

  it("TC-F1-13: un cliente inexistente rechaza con 404", async () => {
    await expect(getRecommendations("no-existe")).rejects.toMatchObject({
      status: 404,
      apiMessage: "El cliente no existe.",
    });
  });
});

describe("getClients", () => {
  it("devuelve los conteos por cliente ordenados por nombre", async () => {
    const clients = await getClients();

    expect(clients.map((client) => client.name)).toEqual(["Cliente Alfa", "Cliente Beta", "Cliente Gamma"]);
    expect(clients[0]).toMatchObject({
      id: "c1", recommendationCount: 5, highPriorityCount: 2, pendingCount: 5, newCount: 3, lastSearchAt: "2026-11-04T13:00:00.000Z",
    });
  });
});

describe("escenarios de demostración", () => {
  it("TC-F1-19: error rechaza las lecturas con 500 y apiMessage", async () => {
    resetMockStore({ latencyMs: 0, scenario: "error" });

    await expect(getMe()).rejects.toMatchObject({ status: 500, apiMessage: LOAD_ERROR });
    await expect(getClients()).rejects.toMatchObject({ status: 500, apiMessage: LOAD_ERROR });
    await expect(getRecommendations("c1")).rejects.toMatchObject({ status: 500, apiMessage: LOAD_ERROR });
  });

  it("TC-F1-19: empty devuelve listas vacías", async () => {
    resetMockStore({ latencyMs: 0, scenario: "empty" });

    expect(await getClients()).toEqual([]);
    expect((await getRecommendations("c1")).recommendations).toEqual([]);
  });

  it("TC-F1-19: denied hace que getMe devuelva role null", async () => {
    resetMockStore({ latencyMs: 0, scenario: "denied" });

    expect((await getMe()).role).toBeNull();
  });

  it("loading no resuelve nunca", async () => {
    resetMockStore({ latencyMs: 0, scenario: "loading" });
    const settled = vi.fn();

    getClients().then(settled, settled);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(settled).not.toHaveBeenCalled();
  });

  it("lee el escenario de la URL y usa normal si no es válido", () => {
    expect(readScenarioFromSearch("?scenario=error")).toBe("error");
    expect(readScenarioFromSearch("?scenario=otro")).toBe("normal");
    expect(readScenarioFromSearch("")).toBe("normal");
  });
});

describe("latencia simulada", () => {
  it("espera la latencia configurada antes de responder", async () => {
    vi.useFakeTimers();
    try {
      resetMockStore({ latencyMs: 300 });
      const settled = vi.fn();
      getClients().then(settled);

      await vi.advanceTimersByTimeAsync(299);
      expect(settled).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(5);
      expect(settled).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("saveClassification", () => {
  it("TC-F1-14: guarda, reemplaza la anterior y rechaza valores fuera de la lista", async () => {
    await saveClassification("r01", { classification: "toClient" });
    const updated = await saveClassification("r01", { classification: "toSales" });

    expect(updated.classification).toBe("toSales");
    const summary = (await getSessionSummary()).find((row) => row.clientId === "c1");
    expect(summary).toMatchObject({ classifiedCount: 1, toClientCount: 0, toSalesCount: 1 });
    await expect(saveClassification("r01", { classification: "otra" })).rejects.toMatchObject({
      status: 400,
      apiMessage: "La clasificación no es válida.",
    });
    await expect(saveClassification("no-existe", { classification: "toClient" })).rejects.toMatchObject({
      status: 404,
      apiMessage: "La recomendación no existe.",
    });
  });

  it("TC-F1-15: valida el motivo, lo recorta y lo descarta con otras clasificaciones", async () => {
    const message = "El motivo debe tener entre 5 y 300 caracteres.";

    await expect(saveClassification("r01", { classification: "incorrect", reason: "abcd" }))
      .rejects.toMatchObject({ status: 400, apiMessage: message });
    await expect(saveClassification("r01", { classification: "noValue", reason: "      " }))
      .rejects.toMatchObject({ status: 400, apiMessage: message });
    await expect(saveClassification("r01", { classification: "incorrect", reason: "a".repeat(301) }))
      .rejects.toMatchObject({ status: 400 });

    const saved = await saveClassification("r01", { classification: "incorrect", reason: "  abcde  " });
    expect(saved.reason).toBe("abcde");
    const discarded = await saveClassification("r01", { classification: "toClient", reason: "no se guarda" });
    expect(discarded.reason).toBeNull();
  });
});

describe("getSessionSummary", () => {
  it("TC-F1-16: calcula 75% con sin valor como correcta y null sin clasificadas", async () => {
    await saveClassification("r01", { classification: "incorrect", reason: "ya se ejecutó" });
    await saveClassification("r02", { classification: "noValue", reason: "no aplica" });
    await saveClassification("r03", { classification: "toClient" });
    await saveClassification("r04", { classification: "toSales" });

    const summary = await getSessionSummary();

    expect(summary[0]).toEqual({
      clientId: "c1", clientName: "Cliente Alfa", classifiedCount: 4, totalCount: 5,
      correctPercentage: 75, toClientCount: 1, toSalesCount: 1,
    });
    expect(summary[1].correctPercentage).toBeNull();
  });
});

describe("exportSessionSummary", () => {
  it("TC-F1-17: encabezado exacto, filas summary y detail, BOM y nombre del archivo", async () => {
    await saveClassification("r02", { classification: "toClient" });

    const { fileName, blob } = await exportSessionSummary();
    const bytes = await readBytes(blob);
    const lines = (await readCsv(blob)).trim().split("\r\n");

    expect(fileName).toMatch(/^radar-mp-resumen-\d{4}-\d{2}-\d{2}-\d{4}\.csv$/);
    expect(blob.type).toBe("text/csv;charset=utf-8");
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(lines[0].replace("﻿", "")).toBe(
      "row_type,client,recommendation_id,position,priority,classification,reason,classified,total,correct_percentage,to_client,to_sales",
    );
    expect(lines[1]).toBe('"summary","Cliente Alfa","","","","","","1","5","100","1","0"');
    expect(lines).toContain('"detail","Cliente Alfa","r02","1","high","toClient","","","","","",""');
  });

  it("TC-F1-18: escapa fórmulas, comillas y comas en el motivo", async () => {
    await saveClassification("r01", { classification: "incorrect", reason: "=SUMA(A1)" });
    await saveClassification("r02", { classification: "noValue", reason: 'dijo "no", y listo' });

    const csv = await readCsv((await exportSessionSummary()).blob);

    expect(csv).toContain(`"'=SUMA(A1)"`);
    expect(csv).toContain('"dijo ""no"", y listo"');
  });
});

describe("searchProposals", () => {
  it("TC-F1-38: espera la latencia, cuenta las nuevas, actualiza la fecha y no cambia la lista", async () => {
    resetMockStore({ latencyMs: 0, searchLatencyMs: 2000 });
    const before = await getRecommendations("c1");
    const settled = vi.fn();
    let searched;
    vi.useFakeTimers();
    try {
      const pending = searchProposals("c1").then((result) => {
        settled();
        return result;
      });
      await vi.advanceTimersByTimeAsync(1990);
      expect(settled).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(20);
      searched = await pending;
      expect(settled).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }

    expect(searched).toMatchObject({ clientId: "c1", clientName: "Cliente Alfa", newCount: 3 });
    expect(searched.searchedAt).not.toBe("2026-11-04T13:00:00.000Z");
    const clients = await getClients();
    const after = await getRecommendations("c1");
    expect(clients[0].lastSearchAt).toBe(searched.searchedAt);
    expect(after.lastSearchAt).toBe(searched.searchedAt);
    expect(after.recommendations).toEqual(before.recommendations);
  });

  it("TC-F1-39: un cliente inexistente rechaza con 404", async () => {
    await expect(searchProposals("no-existe")).rejects.toMatchObject({ status: 404, apiMessage: "El cliente no existe." });
  });

  it("TC-F1-39: con el escenario error rechaza con 500 y el mensaje de búsqueda", async () => {
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "error" });

    await expect(searchProposals("c1")).rejects.toMatchObject({
      status: 500,
      apiMessage: "No se pudo completar la búsqueda. Intente de nuevo.",
    });
  });
});

describe("conjunto de datos inválido", () => {
  it("TC-F1-43: las lecturas rechazan con 500 y el detalle queda en error.details", async () => {
    const dataset = {
      generatedAt: "2026-11-12T15:00:00.000Z", criterion: "Criterio", sdl: { displayName: "SDL de prueba" },
      clients: [{ id: "c1", name: "Cliente Alfa", segment: "Value", lastSearchAt: null }],
      recommendations: [{
        id: "r1", clientId: "c1", priority: "urgente", priorityReason: "x", text: "x", risk: "Si no se actúa, x",
        isNew: false, sources: [{ type: "MP", reference: "MP-1", date: null }],
      }],
    };
    resetMockStore({ latencyMs: 0, dataset });

    const error = await getClients().catch((caught) => caught);

    expect(error).toMatchObject({ status: 500, apiMessage: "El archivo de propuestas no tiene el formato esperado." });
    expect(error.apiMessage).not.toContain("priority");
    expect(error.details).toContain("priority");
  });
});

