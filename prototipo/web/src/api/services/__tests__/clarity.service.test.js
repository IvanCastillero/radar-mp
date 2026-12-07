import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMockStore, trackedEvents } from "api/mocks/radar-mp/mock-store.js";
import { getClarityId, getVisitorTag, initClarity } from "api/services/clarity.js";
import {
  getCostEstimates,
  getRecommendations,
  saveClassification,
  saveCostAdjustment,
  saveCostRating,
  searchProposals,
  trackEvent,
} from "api/services/radar-mp.service.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import { FAKE_API_URL, createFakeBackend } from "./fake-backend.js";

const CLARITY_ID = "zp3tpbep3l";
const clarityScripts = () => document.querySelectorAll("script[src*='clarity.ms']");
const setSearch = (search) => window.history.replaceState(null, "", `/${search}`);

function resetAll() {
  resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal" });
}

// Carga Clarity y sustituye la cola por un espía para revisar las llamadas.
function loadClarityWithSpy() {
  vi.stubEnv("VITE_CLARITY_ID", CLARITY_ID);
  initClarity();
  const spy = vi.fn();
  window.clarity = spy;
  return spy;
}

beforeEach(() => {
  localStorage.clear();
  delete window.clarity;
  clarityScripts().forEach((script) => script.remove());
  setSearch("");
  resetAll();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TC-F1-195: sin VITE_CLARITY_ID no se carga nada", () => {
  it.each([[undefined], ["zp3<b>"]])("con el ID %s no hay script ni window.clarity", async (id) => {
    if (id !== undefined) {
      vi.stubEnv("VITE_CLARITY_ID", id);
    }

    expect(getClarityId()).toBeNull();
    expect(initClarity()).toBe(false);
    expect(clarityScripts()).toHaveLength(0);
    expect("clarity" in window).toBe(false);
  });

  it("trackEvent y los guardados dejan en memoria lo mismo que en la 6", async () => {
    await trackEvent("tab_changed", { tab: "clientes" });
    await saveClassification("r01", { classification: "toClient" });
    await saveCostRating("r02", { rating: "credibleWouldUse" });

    expect(trackedEvents.map((event) => event.type)).toEqual(["tab_changed", "classification_saved", "cost_rated"]);
    expect(trackedEvents[0]).toEqual(expect.objectContaining({ tab: "clientes" }));
    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").classification).toBe("toClient");
    expect("clarity" in window).toBe(false);
  });
});

describe("TC-F1-196: carga e identificación", () => {
  it("agrega un solo script async con el ID y no lo repite", () => {
    vi.stubEnv("VITE_CLARITY_ID", CLARITY_ID);

    expect(initClarity()).toBe(true);
    expect(initClarity()).toBe(true);

    expect(clarityScripts()).toHaveLength(1);
    expect(clarityScripts()[0].async).toBe(true);
    expect(clarityScripts()[0].getAttribute("src")).toBe(`https://www.clarity.ms/tag/${CLARITY_ID}`);
    expect(clarityScripts()[0].textContent).toBe("");
  });

  it("identifica la sesión y fija la etiqueta sdl con ?sdl=", () => {
    vi.stubEnv("VITE_CLARITY_ID", CLARITY_ID);
    setSearch("?sdl=sdl1");

    initClarity();

    expect(Array.from(window.clarity.q, (args) => Array.from(args))).toEqual([
      ["identify", "sdl1", undefined, undefined, "sdl1"],
      ["set", "sdl", "sdl1"],
    ]);
  });

  it.each([
    ["?sdl=SDL1", "sdl1"],
    ["?sdl=<b>", "sin-etiqueta"],
    [`?sdl=${"a".repeat(21)}`, "sin-etiqueta"],
    ["", "sin-etiqueta"],
  ])("getVisitorTag con %s da %s", (search, expected) => {
    setSearch(search);

    expect(getVisitorTag()).toBe(expected);
  });

  it("en modo sdl con un código válido, la etiqueta es el código", () => {
    resetMockStore({ latencyMs: 0, datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });

    expect(getVisitorTag()).toBe("T4K2Q8M1ZP");
  });
});

describe("TC-F1-197: eventos hacia Clarity", () => {
  it.each([
    ["site_opened", {}, null],
    ["tab_changed", { tab: "clientes" }, ["tab", "clientes"]],
    ["client_opened", { clientId: "c1" }, ["client", "c1"]],
    ["search_clicked", { clientId: "c1" }, ["search", "c1"]],
    ["services_opened", { clientId: "c1" }, ["services", "c1"]],
    ["filter_changed", { tab: "propuestas", filter: "product", value: "selected" }, ["filter", "propuestas/product/selected"]],
    ["classification_saved", { recommendationId: "r01", value: "toClient" }, ["classification", "r01 · toClient"]],
    ["cost_rated", { recommendationId: "r02", value: "notCredible" }, ["cost_rating", "r02 · notCredible"]],
    ["assumptions_adjusted", { recommendationId: "r02", fields: ["offHoursRate", "actionRate"] }, ["assumptions", "r02 · offHoursRate,actionRate"]],
  ])("%s llama event y su etiqueta", async (type, data, tag) => {
    const spy = loadClarityWithSpy();

    await trackEvent(type, data);

    expect(spy.mock.calls).toEqual(tag === null ? [["event", type]] : [["event", type], ["set", ...tag]]);
  });

  it("un tipo que no está en V3.3 no llama a Clarity y trackedEvents queda igual", async () => {
    const spy = loadClarityWithSpy();

    await trackEvent("tipo_inventado", { tab: "x" });
    await trackEvent("tab_changed", { tab: "clientes", texto: "libre" });

    expect(spy.mock.calls).toEqual([["event", "tab_changed"], ["set", "tab", "clientes"]]);
    expect(trackedEvents).toHaveLength(1);
    expect(Object.keys(trackedEvents[0]).sort()).toEqual(["occurredAt", "tab", "type", "visitId"]);
  });
});

describe("TC-F1-198: respuestas como etiquetas", () => {
  it("saveClassification envía id, cliente, valor y motivo", async () => {
    const spy = loadClarityWithSpy();

    await saveClassification("r01", { classification: "toClient", reason: "Se revisa en enero" });

    expect(spy).toHaveBeenCalledWith("event", "classification_saved");
    expect(spy.mock.calls.filter((call) => call[0] === "set")).toEqual([
      ["set", "classification", "r01 · Cliente Alfa · toClient · Se revisa en enero"],
    ]);
  });

  it("saveCostRating envía la etiqueta cost_rating, con y sin motivo", async () => {
    const spy = loadClarityWithSpy();

    await saveCostRating("r02", { rating: "notCredible", reason: "El costo no refleja el caso" });
    await saveCostRating("r04", { rating: "credibleWouldUse" });

    expect(spy.mock.calls.filter((call) => call[0] === "set")).toEqual([
      ["set", "cost_rating", "r02 · Cliente Alfa · notCredible · El costo no refleja el caso"],
      ["set", "cost_rating", "r04 · Cliente Alfa · credibleWouldUse"],
    ]);
  });

  it("recorta la etiqueta a 255 caracteres", async () => {
    const spy = loadClarityWithSpy();

    await saveClassification("r01", { classification: "toClient", reason: "x".repeat(290) });

    const [, , value] = spy.mock.calls.find((call) => call[0] === "set");
    expect(value).toHaveLength(255);
    expect(value.startsWith("r01 · Cliente Alfa · toClient · xxx")).toBe(true);
  });

  it("un guardado que falla no llama set", async () => {
    const spy = loadClarityWithSpy();

    await expect(saveClassification("no-existe", { classification: "toClient" })).rejects.toThrow();
    await expect(saveCostRating("no-existe", { rating: "credibleWouldUse" })).rejects.toThrow();

    expect(spy.mock.calls.filter((call) => call[0] === "set")).toEqual([]);
  });

  it("si window.clarity lanza un error, el guardado resuelve y el evento queda registrado", async () => {
    loadClarityWithSpy();
    window.clarity = () => {
      throw new Error("falla de Clarity");
    };

    await expect(saveClassification("r01", { classification: "toClient" })).resolves.toEqual(
      expect.objectContaining({ id: "r01", classification: "toClient" }),
    );

    expect(trackedEvents.map((event) => event.type)).toEqual(["classification_saved"]);
  });
});

const ADJUSTED = { offHoursRate: [0.2, 0.3] };

// Un ajuste válido: parte de los supuestos de la fila y cambia uno.
async function adjustFirstCostRow() {
  const { recommendations } = await getCostEstimates("c1");
  const row = recommendations.find((item) => item.id === "r02");
  return saveCostAdjustment("r02", { ...row.assumptions, ...ADJUSTED });
}

describe("TC-F1-199: las respuestas sobreviven a la recarga", () => {
  it("guarda las cuatro respuestas en radar-mp:sdl1 y las restaura con la memoria vacía", async () => {
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    setSearch("?sdl=sdl1");
    resetAll();

    await saveClassification("r01", { classification: "incorrect", reason: "No aplica al cliente" });
    await saveCostRating("r02", { rating: "notCredible", reason: "El costo no refleja el caso" });
    await adjustFirstCostRow();
    await searchProposals("c1");

    const stored = JSON.parse(localStorage.getItem("radar-mp:sdl1"));
    expect(Object.keys(stored.classifications)).toEqual(["r01"]);
    expect(Object.keys(stored.costRatings)).toEqual(["r02"]);
    expect(Object.keys(stored.costAdjustments)).toEqual(["r02"]);
    expect(Object.keys(stored.searches)).toEqual(["c1"]);

    resetAll();
    const { recommendations, lastSearchAt } = await getRecommendations("c1");
    const estimates = await getCostEstimates("c1");
    const row = estimates.recommendations.find((item) => item.id === "r02");

    expect(recommendations.find((item) => item.id === "r01")).toEqual(
      expect.objectContaining({ classification: "incorrect", reason: "No aplica al cliente" }),
    );
    expect(row.rating).toBe("notCredible");
    expect(row.adjustedFields).toEqual(["offHoursRate"]);
    expect(lastSearchAt).toBe(stored.searches.c1);
  });

  it("una búsqueda restaurada vuelve a mostrar las propuestas pendientes de ese cliente", async () => {
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    setSearch("?sdl=sdl1");
    const dataset = {
      ...JSON.parse(JSON.stringify((await import("api/mocks/radar-mp/fixtures/demo.json")).default)),
    };
    dataset.recommendations.find((item) => item.id === "r01").pendingSearch = true;
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, dataset, requireCostAssumptions: true });
    expect((await getRecommendations("c1")).recommendations.map((item) => item.id)).not.toContain("r01");

    await searchProposals("c1");
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, dataset, requireCostAssumptions: true });

    expect((await getRecommendations("c1")).recommendations.map((item) => item.id)).toContain("r01");
  });
});

describe("TC-F1-200: datos dañados o sin almacenamiento", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    setSearch("?sdl=sdl1");
    resetAll();
  });

  it("un JSON dañado no rompe la carga", async () => {
    localStorage.setItem("radar-mp:sdl1", "{no es json");

    const { recommendations } = await getRecommendations("c1");

    expect(recommendations.every((item) => item.classification === "pending")).toBe(true);
  });

  it("descarta ids que no son del conjunto y valores que no están en la lista, y conserva lo válido", async () => {
    localStorage.setItem("radar-mp:sdl1", JSON.stringify({
      classifications: {
        r01: { classification: "toSales", reason: null },
        r02: { classification: "inventada", reason: null },
        "no-existe": { classification: "toClient", reason: null },
      },
      costRatings: { r02: { rating: "otra", reason: null } },
    }));

    const { recommendations } = await getRecommendations("c1");

    expect(recommendations.find((item) => item.id === "r01").classification).toBe("toSales");
    expect(recommendations.find((item) => item.id === "r02").classification).toBe("pending");
  });

  it("si setItem lanza, saveClassification resuelve y la respuesta queda en memoria", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("almacenamiento lleno");
    });

    await expect(saveClassification("r01", { classification: "toClient" })).resolves.toBeDefined();

    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").classification).toBe("toClient");
  });

  it("si getItem lanza, el portal carga sin respuestas", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });

    await expect(getRecommendations("c1")).resolves.toBeDefined();
  });
});

describe("TC-F1-201: el plan B no se activa sin la variable o con backend", () => {
  const storageKeys = () => Object.keys(localStorage).filter((key) => key.startsWith("radar-mp:"));

  it("sin VITE_RADAR_LOCAL_ANSWERS no escribe nada", async () => {
    setSearch("?sdl=sdl1");
    resetAll();

    await saveClassification("r01", { classification: "toClient" });

    expect(storageKeys()).toEqual([]);
  });

  it("con la variable pero con backend no escribe nada", async () => {
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
    const backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: t4k2q8m1zp } });
    vi.stubGlobal("fetch", backend.fetch);
    setSearch("?sdl=T4K2Q8M1ZP");
    resetMockStore({ latencyMs: 0, searchLatencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });

    await saveClassification("r01", { classification: "toClient" });

    expect(storageKeys()).toEqual([]);
  });
});
