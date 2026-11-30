import { afterEach, describe, expect, it, vi } from "vitest";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import {
  getCostEstimates,
  getMe,
  getRecommendations,
  saveClassification,
  saveCostRating,
  trackEvent,
} from "api/services/radar-mp.service.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import { FAKE_API_URL, createFakeBackend } from "./fake-backend.js";

let backend;

function useBackend(answers) {
  vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
  backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: t4k2q8m1zp }, answers });
  vi.stubGlobal("fetch", backend.fetch);
  resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const eventCalls = () => backend.calls.filter((call) => call.path.endsWith("/events"));

describe("TC-F1-139: reintento único de eventos", () => {
  it("429 y luego 200: envía dos veces, la segunda a los 2000 ms", async () => {
    useBackend();
    vi.useFakeTimers();
    let attempts = 0;
    const original = backend.fetch;
    vi.stubGlobal("fetch", (url, options) => {
      attempts += 1;
      backend.failWith = attempts === 1 ? "throttled" : null;
      return original(url, options);
    });

    await expect(trackEvent("tab_changed", { tab: "resumen" })).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(1999);
    expect(eventCalls()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(eventCalls()).toHaveLength(2);
    expect(backend.events).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10000);
    expect(eventCalls()).toHaveLength(2);
  });

  it.each(["throttled", "network"])("%s dos veces: dos intentos y ninguno más, sin rechazar", async (mode) => {
    useBackend();
    vi.useFakeTimers();
    backend.failWith = mode;

    await expect(trackEvent("site_opened")).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(60000);

    expect(eventCalls()).toHaveLength(2);
  });

  it("200: un solo intento", async () => {
    useBackend();
    vi.useFakeTimers();

    await trackEvent("site_opened");
    await vi.advanceTimersByTimeAsync(60000);

    expect(eventCalls()).toHaveLength(1);
  });

  it("un 500 no se reintenta", async () => {
    useBackend();
    vi.useFakeTimers();
    backend.failWith = "status";

    await trackEvent("site_opened");
    await vi.advanceTimersByTimeAsync(60000);

    expect(eventCalls()).toHaveLength(1);
  });
});

describe("TC-F1-142: respuestas guardadas con campos conocidos", () => {
  const stored = async (answers) => {
    useBackend(answers);
    await getMe();
    return Promise.all([getRecommendations("c1"), getCostEstimates("c1")]);
  };

  it("clasificación: descarta campos extra y motivos que no son texto o pasan de 300", async () => {
    const [{ recommendations }] = await stored({
      T4K2Q8M1ZP: {
        classifications: {
          r01: { classification: "toClient", reason: { x: 1 }, extra: "y" },
          r02: { classification: "incorrect", reason: "a".repeat(301) },
          r03: { classification: "incorrect", reason: "a".repeat(300) },
        },
        costRatings: {},
        costAdjustments: {},
        searches: {},
      },
    });
    const byId = (id) => recommendations.find((item) => item.id === id);

    expect(byId("r01").classification).toBe("toClient");
    expect(byId("r01").reason ?? null).toBeNull();
    expect(byId("r02").reason ?? null).toBeNull();
    expect(byId("r03").reason).toBe("a".repeat(300));
  });

  it("calificación: guarda solo { rating, reason }", async () => {
    const [, costs] = await stored({
      T4K2Q8M1ZP: {
        classifications: {},
        costRatings: { r02: { rating: "notCredible", reason: ["no texto"], extra: "y" } },
        costAdjustments: {},
        searches: {},
      },
    });
    const row = costs.recommendations.find((item) => item.id === "r02");

    expect(row.rating).toBe("notCredible");
    expect(row.reason ?? null).toBeNull();
    expect(JSON.stringify(row)).not.toMatch(/"extra"/);
  });
});

describe("TC-F1-145: limpieza del motivo", () => {
  it("quita U+200B y U+FEFF del motivo de clasificación y de calificación, antes de enviarlo", async () => {
    useBackend();
    await saveClassification("r01", { classification: "incorrect", reason: "Ya​ se﻿ ejecutó  hoy" });
    await saveCostRating("r02", { rating: "notCredible", reason: "El costo​ no﻿ refleja el caso" });

    const puts = backend.calls.filter((call) => call.method === "PUT");
    expect(puts[0].body.reason).toBe("Ya se ejecutó hoy");
    expect(puts[1].body.reason).toBe("El costo no refleja el caso");
  });

  it("conserva el salto de línea", async () => {
    useBackend();
    await saveClassification("r01", { classification: "incorrect", reason: "Línea uno\nLínea dos" });

    expect(backend.calls.find((call) => call.method === "PUT").body.reason).toBe("Línea uno\nLínea dos");
  });

  it("un motivo que queda con menos de 5 caracteres rechaza con 400 sin llamar al backend", async () => {
    useBackend();

    await expect(saveClassification("r01", { classification: "incorrect", reason: "a​b​c﻿d" }))
      .rejects.toMatchObject({ status: 400 });
    await expect(saveCostRating("r02", { rating: "notCredible", reason: "​​​​​​​​​​​corto" }))
      .rejects.toMatchObject({ status: 400 });
    expect(backend.calls.filter((call) => call.method === "PUT")).toHaveLength(0);
  });

  it("sin backend también guarda el motivo limpio", async () => {
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", datasetName: "demo" });
    await saveClassification("r01", { classification: "incorrect", reason: "Ya​ se ejecutó" });
    const { recommendations } = await getRecommendations("c1");

    expect(recommendations.find((item) => item.id === "r01").reason).toBe("Ya se ejecutó");
  });
});

describe("TC-F1-178: filter_changed", () => {
  it("envía solo type, visitId, occurredAt, tab, filter y value; un campo extra no sale", async () => {
    useBackend();

    await trackEvent("filter_changed", { tab: "clientes", filter: "name", value: "text", text: "x" });

    await vi.waitFor(() => expect(backend.events).toHaveLength(1));
    expect(Object.keys(backend.events[0]).sort()).toEqual(["filter", "occurredAt", "tab", "type", "value", "visitId"]);
    expect(backend.events[0]).toMatchObject({ type: "filter_changed", tab: "clientes", filter: "name", value: "text" });
  });
});
