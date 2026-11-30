import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMockStore, trackedEvents } from "api/mocks/radar-mp/mock-store.js";
import {
  ServiceError,
  getClients,
  getCostEstimates,
  getCostSummary,
  getMe,
  getRecommendations,
  getSessionSummary,
  isBackendEnabled,
  saveClassification,
  saveCostAdjustment,
  saveCostRating,
  searchProposals,
  trackEvent,
} from "api/services/radar-mp.service.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import { FAKE_API_URL, createFakeBackend } from "./fake-backend.js";

const LOAD_MESSAGE = "No se pudo cargar la información. Intente de nuevo en unos minutos.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let backend;

function useBackend(answers) {
  vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
  backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: t4k2q8m1zp }, answers });
  vi.stubGlobal("fetch", backend.fetch);
  resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });
}

const backendCalls = () => backend.calls.filter((call) => call.path.endsWith("/events") === false);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("TC-F1-108: guardar con backend", () => {
  beforeEach(() => useBackend());

  it("isBackendEnabled es true con VITE_RADAR_API_URL y modo sdl", () => {
    expect(isBackendEnabled()).toBe(true);
  });

  it("saveClassification envía el PUT con el cuerpo exacto y aplica en memoria al responder bien", async () => {
    await saveClassification("r01", { classification: "incorrect", reason: "  No aplica al cliente  " });
    await saveClassification("r02", { classification: "toClient", reason: "se descarta" });

    expect(backendCalls()).toEqual([
      expect.objectContaining({
        method: "PUT",
        path: "/sdl/T4K2Q8M1ZP/classifications/r01",
        body: { classification: "incorrect", reason: "No aplica al cliente" },
      }),
      expect.objectContaining({
        method: "PUT",
        path: "/sdl/T4K2Q8M1ZP/classifications/r02",
        body: { classification: "toClient", reason: null },
      }),
    ]);
    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").classification).toBe("incorrect");
  });

  it("saveCostRating envía { rating, reason } y aplica en memoria", async () => {
    await saveCostRating("r02", { rating: "notCredible", reason: "El costo no refleja el caso" });

    expect(backend.calls[0]).toEqual(expect.objectContaining({
      method: "PUT",
      path: "/sdl/T4K2Q8M1ZP/cost-ratings/r02",
      body: { rating: "notCredible", reason: "El costo no refleja el caso" },
    }));
    const { recommendations } = await getCostEstimates("c1");
    expect(recommendations.find((item) => item.id === "r02").rating).toBe("notCredible");
  });

  it("saveCostAdjustment envía solo las claves que difieren de la tabla, y vacío si no queda ninguna", async () => {
    const { recommendations } = await getCostEstimates("c1");
    const row = recommendations.find((item) => item.id === "r01");
    const changed = { ...row.assumptions, downtimeHours: [row.assumptions.downtimeHours[0] + 1, row.assumptions.downtimeHours[1] + 2] };

    await saveCostAdjustment("r01", changed);
    await saveCostAdjustment("r01", row.tableAssumptions);

    const puts = backendCalls();
    expect(puts.map((call) => [call.method, call.path])).toEqual([
      ["PUT", "/sdl/T4K2Q8M1ZP/cost-adjustments/r01"],
      ["PUT", "/sdl/T4K2Q8M1ZP/cost-adjustments/r01"],
    ]);
    expect(puts[0].body).toEqual({ assumptions: { downtimeHours: changed.downtimeHours } });
    expect(puts[1].body).toEqual({ assumptions: {} });
    const after = (await getCostEstimates("c1")).recommendations.find((item) => item.id === "r01");
    expect(after.adjustedFields).toEqual([]);
  });

  it("TC-F1-146: searchProposals envía {} a la ruta del cliente y aplica la hora que devuelve el backend", async () => {
    backend.serverNow = "2026-11-27T09:30:00.000Z";
    const result = await searchProposals("c1");

    expect(result.searchedAt).toBe("2026-11-27T09:30:00.000Z");
    expect(backend.calls[0]).toEqual(expect.objectContaining({
      method: "PUT",
      path: "/sdl/T4K2Q8M1ZP/searches/c1",
      body: {},
    }));
    const clients = await getClients();
    expect(clients.find((client) => client.id === "c1").lastSearchAt).toBe(result.searchedAt);
  });

  it.each(["status", "network"])("con falla del backend (%s) rechaza con el mensaje de guardado y la memoria no cambia", async (mode) => {
    backend.failWith = mode;
    const before = {
      recommendations: (await getRecommendations("c1")).recommendations,
      costs: (await getCostEstimates("c1")).recommendations,
      clients: await getClients(),
    };
    const row = before.costs.find((item) => item.id === "r01");
    const changed = { ...row.assumptions, downtimeHours: [111, 222] };

    const errors = await Promise.all([
      saveClassification("r01", { classification: "toClient" }).catch((error) => error),
      saveCostRating("r02", { rating: "credibleWouldUse" }).catch((error) => error),
      saveCostAdjustment("r01", changed).catch((error) => error),
      searchProposals("c1").catch((error) => error),
    ]);

    errors.forEach((error) => expect(error).toBeInstanceOf(ServiceError));
    expect(errors.map((error) => error.apiMessage)).toEqual([
      "No se pudo guardar la clasificación. Intente de nuevo.",
      "No se pudo guardar la calificación. Intente de nuevo.",
      "No se pudieron guardar los ajustes. Intente de nuevo.",
      "No se pudo completar la búsqueda. Intente de nuevo.",
    ]);
    expect((await getRecommendations("c1")).recommendations).toEqual(before.recommendations);
    expect((await getCostEstimates("c1")).recommendations).toEqual(before.costs);
    expect(await getClients()).toEqual(before.clients);
    expect(trackedEvents).toEqual([]);
  });

  it("un motivo inválido rechaza con 400 sin llamar al backend", async () => {
    const errors = await Promise.all([
      saveClassification("r01", { classification: "incorrect", reason: "no" }).catch((error) => error),
      saveCostRating("r02", { rating: "notCredible", reason: "corto" }).catch((error) => error),
      saveClassification("r01", { classification: "otra" }).catch((error) => error),
      saveCostAdjustment("r01", { downtimeHours: [-1, 2] }).catch((error) => error),
    ]);

    expect(errors.map((error) => error.status)).toEqual([400, 400, 400, 400]);
    expect(backend.calls).toEqual([]);
  });
});

describe("TC-F1-109: leer lo guardado al abrir", () => {
  const SAVED_AT = "2026-11-20T15:00:00.000Z";
  const answers = {
    T4K2Q8M1ZP: {
      classifications: { r01: { classification: "toClient", reason: null } },
      costRatings: { r02: { rating: "notCredible", reason: "No es creíble por el tiempo" } },
      costAdjustments: { r04: { downtimeHours: [111, 222] } },
      searches: { c1: SAVED_AT },
    },
  };

  it("tras getMe, las lecturas y los dos resúmenes traen lo guardado", async () => {
    useBackend(answers);

    const me = await getMe();

    expect(me.linkStatus).toBe("valid");
    expect(backend.calls[0]).toEqual(expect.objectContaining({ method: "GET", path: "/sdl/T4K2Q8M1ZP/answers" }));
    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").classification).toBe("toClient");
    const costs = (await getCostEstimates("c1")).recommendations;
    expect(costs.find((item) => item.id === "r02")).toEqual(expect.objectContaining({
      rating: "notCredible", reason: "No es creíble por el tiempo",
    }));
    expect(costs.find((item) => item.id === "r04").adjustedFields).toEqual(["downtimeHours"]);
    expect((await getClients()).find((client) => client.id === "c1").lastSearchAt).toBe(SAVED_AT);
    expect((await getSessionSummary()).find((row) => row.clientId === "c1").classifiedCount).toBe(1);
    const costSummary = (await getCostSummary()).clients.find((row) => row.clientId === "c1");
    expect(costSummary).toEqual(expect.objectContaining({ highRatedCount: 1, adjustedCount: 1 }));
  });

  it("si la lectura responde 500, getMe rechaza con 500 y el mensaje de carga", async () => {
    useBackend(answers);
    backend.failWith = "status";

    const error = await getMe().catch((caught) => caught);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error.status).toBe(500);
    expect(error.apiMessage).toBe(LOAD_MESSAGE);
  });

  it("un enlace no válido no llama al backend", async () => {
    useBackend(answers);
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=ZZZZ9ZZZZ9" });

    const me = await getMe();

    expect(me.linkStatus).toBe("invalid");
    expect(backend.calls).toEqual([]);
  });
});

describe("TC-F1-110: eventos", () => {
  beforeEach(() => useBackend());

  const eventsSent = () => vi.waitFor(() => expect(backend.events.length).toBeGreaterThan(0));

  it("cada tipo de V3.3 se envía por POST con visitId único de la carga, occurredAt ISO y solo sus campos", async () => {
    const samples = [
      ["site_opened", {}],
      ["tab_changed", { tab: "resumen" }],
      ["client_opened", { clientId: "c1" }],
      ["classification_saved", { recommendationId: "r01", value: "toClient" }],
      ["cost_rated", { recommendationId: "r02", value: "notCredible" }],
      ["assumptions_adjusted", { recommendationId: "r01", fields: ["downtimeHours"] }],
      ["search_clicked", { clientId: "c1" }],
    ];

    samples.forEach(([type, data]) => trackEvent(type, data));
    await vi.waitFor(() => expect(backend.events).toHaveLength(samples.length));

    expect(backend.calls.every((call) => call.method === "POST" && call.path === "/sdl/T4K2Q8M1ZP/events")).toBe(true);
    backend.events.forEach((event, index) => {
      const [type, data] = samples[index];
      expect(event).toEqual({ type, visitId: expect.stringMatching(UUID), occurredAt: expect.any(String), ...data });
      expect(new Date(event.occurredAt).toISOString()).toBe(event.occurredAt);
    });
    expect(new Set(backend.events.map((event) => event.visitId)).size).toBe(1);
  });

  it("descarta los campos no permitidos (reason, text, clientName) y los tipos desconocidos", async () => {
    await trackEvent("client_opened", { clientId: "c1", clientName: "Cliente Delta", text: "x", reason: "motivo" });
    await trackEvent("otro_tipo", { clientId: "c1" });
    await trackEvent("tab_changed", { clientId: "c1", tab: "clientes" });
    await eventsSent();

    expect(backend.events).toEqual([
      { type: "client_opened", visitId: expect.any(String), occurredAt: expect.any(String), clientId: "c1" },
      { type: "tab_changed", visitId: expect.any(String), occurredAt: expect.any(String), tab: "clientes" },
    ]);
  });

  it("si fetch rechaza o el backend responde 500, trackEvent resuelve sin error", async () => {
    backend.failWith = "network";
    await expect(trackEvent("site_opened")).resolves.toBeUndefined();
    backend.failWith = "status";
    await expect(trackEvent("site_opened")).resolves.toBeUndefined();
    await vi.waitFor(() => expect(backend.calls).toHaveLength(2));
  });

  it("guardar registra classification_saved, cost_rated y assumptions_adjusted sin motivos", async () => {
    const row = (await getCostEstimates("c1")).recommendations.find((item) => item.id === "r01");

    await saveClassification("r01", { classification: "incorrect", reason: "Motivo confidencial de prueba" });
    await saveCostRating("r02", { rating: "notCredible", reason: "Otro motivo confidencial" });
    await saveCostAdjustment("r01", { ...row.assumptions, downtimeHours: [111, 222] });
    await vi.waitFor(() => expect(backend.events).toHaveLength(3));

    const bare = (event) => { const { visitId, occurredAt, ...rest } = event; return rest; };
    expect(backend.events.map(bare)).toEqual([
      { type: "classification_saved", recommendationId: "r01", value: "incorrect" },
      { type: "cost_rated", recommendationId: "r02", value: "notCredible" },
      { type: "assumptions_adjusted", recommendationId: "r01", fields: ["downtimeHours"] },
    ]);
    expect(JSON.stringify(backend.events)).not.toMatch(/confidencial/);
  });

  it("resetMockStore reinicia el visitId (otra carga de página)", async () => {
    await trackEvent("site_opened");
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });
    await trackEvent("site_opened");
    await vi.waitFor(() => expect(backend.events).toHaveLength(2));

    expect(backend.events[0].visitId).not.toBe(backend.events[1].visitId);
  });
});

describe("TC-F1-112: sin backend", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_RADAR_API_URL", "");
    backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: t4k2q8m1zp } });
    vi.stubGlobal("fetch", backend.fetch);
  });

  it.each([
    ["demo", { datasetName: "demo" }],
    ["sdl", { datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" }],
  ])("en modo %s no llama a fetch con la URL del backend y los eventos quedan en memoria", async (_, overrides) => {
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", ...overrides });

    expect(isBackendEnabled()).toBe(false);
    await getMe();
    await saveClassification("r01", { classification: "toClient" });
    await saveCostRating("r02", { rating: "credibleWouldUse" });
    await searchProposals("c1");
    await trackEvent("tab_changed", { tab: "resumen", reason: "no permitido" });

    expect(backend.calls).toEqual([]);
    expect(trackedEvents.map(({ type }) => type)).toEqual(["classification_saved", "cost_rated", "tab_changed"]);
    expect(trackedEvents[2]).toEqual({ type: "tab_changed", visitId: expect.stringMatching(UUID), occurredAt: expect.any(String), tab: "resumen" });
  });

  it("con VITE_RADAR_API_URL pero en modo demo, isBackendEnabled es false", () => {
    vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });

    expect(isBackendEnabled()).toBe(false);
  });
});

describe("TC-F1-134: ids en las rutas y respuestas guardadas corruptas", () => {
  it("con un id r-01_a la ruta lleva el id codificado con encodeURIComponent", async () => {
    vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
    const dataset = JSON.parse(JSON.stringify(t4k2q8m1zp));
    dataset.recommendations[0].id = "r-01_a";
    backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: dataset } });
    vi.stubGlobal("fetch", backend.fetch);
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });

    await saveClassification("r-01_a", { classification: "toClient" });

    expect(backend.calls[0].path).toBe(`/sdl/T4K2Q8M1ZP/classifications/${encodeURIComponent("r-01_a")}`);
  });

  it("applyStoredAnswers descarta r99, una clasificación urgent y un ajuste con min > max, y aplica el resto", async () => {
    useBackend({
      T4K2Q8M1ZP: {
        classifications: {
          r01: { classification: "toClient", reason: null },
          r99: { classification: "toClient", reason: null },
          r02: { classification: "urgent", reason: null },
        },
        costRatings: {
          r02: { rating: "notCredible", reason: "No es creíble por el tiempo" },
          r98: { rating: "notCredible", reason: "No existe la propuesta" },
          r01: { rating: "excelente", reason: null },
        },
        costAdjustments: {
          r04: { downtimeHours: [111, 222] },
          r01: { downtimeHours: [500, 10] },
          r97: { downtimeHours: [1, 2] },
        },
        searches: { c1: "2026-11-20T15:00:00.000Z", c99: "2026-11-20T15:00:00.000Z" },
      },
    });

    await getMe();

    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").classification).toBe("toClient");
    expect(recommendations.find((item) => item.id === "r02").classification).toBe("pending");
    const costs = (await getCostEstimates("c1")).recommendations;
    expect(costs.find((item) => item.id === "r02")).toEqual(expect.objectContaining({ rating: "notCredible" }));
    expect(costs.find((item) => item.id === "r01").adjustedFields).toEqual([]);
    expect(costs.find((item) => item.id === "r01").rating).toBe("pending");
    expect(costs.find((item) => item.id === "r04").adjustedFields).toEqual(["downtimeHours"]);
    expect((await getClients()).find((client) => client.id === "c1").lastSearchAt).toBe("2026-11-20T15:00:00.000Z");
    const summary = await getSessionSummary();
    expect(summary.find((row) => row.clientId === "c1").classifiedCount).toBe(1);
  });
});

describe("TC-F1-136: códigos de 10 a 12 caracteres", () => {
  it.each(["TST4K2", "ABCDEFGHIJKLM"])("el código %s da invalid sin ninguna petición", async (code) => {
    useBackend();
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: `?sdl=${code}` });

    const me = await getMe();

    expect(me.linkStatus).toBe("invalid");
    expect(backend.calls).toEqual([]);
  });

  it("T4K2Q8M1ZP es válido", async () => {
    useBackend();

    expect((await getMe()).linkStatus).toBe("valid");
  });
});

describe("TC-F1-110: un 429 en eventos no se nota", () => {
  it("trackEvent resuelve sin error cuando el backend responde 429", async () => {
    useBackend();
    backend.failWith = "throttled";

    await expect(trackEvent("tab_changed", { tab: "resumen" })).resolves.toBeUndefined();
    await vi.waitFor(() => expect(backend.calls).toHaveLength(1));
  });
});

describe("TC-F1-146: la hora de la búsqueda la pone el servidor", () => {
  it("con el reloj del equipo desfasado, la memoria y la respuesta usan la hora del backend", async () => {
    useBackend();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2001-01-01T00:00:00.000Z"));
    try {
      const result = await searchProposals("c1");
      const clients = await getClients();

      expect(result.searchedAt).toBe(backend.serverNow);
      expect(clients.find((client) => client.id === "c1").lastSearchAt).toBe(backend.serverNow);
    } finally {
      vi.useRealTimers();
    }
  });

  it("si el backend no devuelve una hora válida, rechaza con el mensaje de búsqueda", async () => {
    useBackend();
    backend.serverNow = "no es una fecha";

    await expect(searchProposals("c1")).rejects.toMatchObject({ apiMessage: "No se pudo completar la búsqueda. Intente de nuevo." });
  });
});
