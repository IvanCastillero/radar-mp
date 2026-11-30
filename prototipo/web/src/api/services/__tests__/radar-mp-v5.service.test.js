import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import { validateDataset } from "api/mocks/radar-mp/validate-dataset.js";
import { getClients, getMe, getRecommendations } from "api/services/radar-mp.service.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import t9q7w3r5xn from "../../../../datasets/sdl/T9Q7W3R5XN.json";

const FILES = { T4K2Q8M1ZP: t4k2q8m1zp, T9Q7W3R5XN: t9q7w3r5xn };

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

// fetch simulado: sirve los conjuntos de prueba por URL y responde 403 al resto (como CloudFront).
function stubFetch(extraFiles = {}) {
  const files = { ...FILES, ...extraFiles };
  const fetchMock = vi.fn(async (url) => {
    const match = /^\/data\/sdl\/([A-Z0-9]{10,12})\.json$/.exec(String(url));
    const body = match ? files[match[1]] : undefined;
    return body === undefined ? jsonResponse({}, 403) : jsonResponse(body);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function useSdlLink(search) {
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("modo sdl: conjunto por código", () => {
  beforeEach(() => {
    stubFetch();
  });

  it("TC-F1-102: ?sdl=T4K2Q8M1ZP da linkStatus valid, sdlCode y los clientes de T4K2Q8M1ZP.json", async () => {
    useSdlLink("?sdl=T4K2Q8M1ZP");

    const me = await getMe();
    const clients = await getClients();

    expect(me).toEqual({ displayName: t4k2q8m1zp.sdl.displayName, role: "SDL", sdlCode: "T4K2Q8M1ZP", linkStatus: "valid" });
    expect(clients.map((client) => client.name)).toEqual(["Cliente Delta", "Cliente Épsilon", "Cliente Zeta"]);
    expect(fetch).toHaveBeenCalledWith("/data/sdl/T4K2Q8M1ZP.json");
  });

  it("TC-F1-102: ?sdl=T9Q7W3R5XN carga los clientes de T9Q7W3R5XN.json, distintos de los de T4K2Q8M1ZP", async () => {
    useSdlLink("?tab=clientes&sdl=T9Q7W3R5XN");

    const me = await getMe();
    const clients = await getClients();
    const { recommendations } = await getRecommendations(clients[0].id);

    expect(me.sdlCode).toBe("T9Q7W3R5XN");
    expect(clients.map((client) => client.name)).toEqual(["Cliente Eta", "Cliente Iota", "Cliente Theta"]);
    expect(recommendations[0].text).toBe(t9q7w3r5xn.recommendations.find((item) => item.id === recommendations[0].id).text);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("TC-F1-102: demo y session no cambian: linkStatus valid y sdlCode null, sin pedir archivos", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });

    const me = await getMe();

    expect(me).toEqual({ displayName: demo.sdl.displayName, role: "SDL", sdlCode: null, linkStatus: "valid" });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("modo sdl: enlace no válido", () => {
  it.each([
    ["sin sdl", ""],
    ["con una ruta", "?sdl=../x"],
    ["con minúsculas y pocos caracteres", "?sdl=abc1"],
    ["con 6 caracteres (código corto de la versión anterior)", "?sdl=TST4K2"],
    ["con 9 caracteres", "?sdl=ABCDEFGHI"],
    ["con 13 caracteres", "?sdl=ABCDEFGHIJKLM"],
    ["con una barra codificada", "?sdl=T4K2Q8M1ZP%2F.."],
    ["vacío", "?sdl="],
  ])("TC-F1-103: %s da invalid y role null sin llamar a fetch", async (_label, search) => {
    const fetchMock = stubFetch();
    useSdlLink(search);

    const me = await getMe();

    expect(me.linkStatus).toBe("invalid");
    expect(me.role).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-F1-103: ZZZZ9ZZZZ9 con formato válido y archivo con 403 da invalid tras una sola petición", async () => {
    const fetchMock = stubFetch();
    useSdlLink("?sdl=ZZZZ9ZZZZ9");

    const me = await getMe();

    expect(me).toMatchObject({ linkStatus: "invalid", role: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/data/sdl/ZZZZ9ZZZZ9.json");
  });

  it("TC-F1-103: un archivo sin fictitious da invalid", async () => {
    const withoutMark = JSON.parse(JSON.stringify(t4k2q8m1zp));
    delete withoutMark.fictitious;
    stubFetch({ NOMARK: withoutMark });
    useSdlLink("?sdl=NOMARK");

    expect((await getMe()).linkStatus).toBe("invalid");
  });

  it("TC-F1-103: un JSON ilegible da invalid", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => { throw new SyntaxError("Unexpected token"); },
    })));
    useSdlLink("?sdl=BADJSN");

    expect((await getMe()).linkStatus).toBe("invalid");
  });

  it("TC-F1-103: con enlace no válido, las demás funciones de datos rechazan con 404", async () => {
    stubFetch();
    useSdlLink("?sdl=ZZZZ9ZZZZ9");

    await expect(getClients()).rejects.toMatchObject({ status: 404, apiMessage: "El enlace no es válido." });
  });

  it("una falla de red no se confunde con enlace no válido: rechaza con el error de carga", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    useSdlLink("?sdl=T4K2Q8M1ZP");

    await expect(getMe()).rejects.toMatchObject({
      status: 500,
      apiMessage: "No se pudo cargar la información. Intente de nuevo en unos minutos.",
    });
  });
});

describe("validateDataset con requireFictitious", () => {
  const clone = () => JSON.parse(JSON.stringify(demo));

  it("TC-F1-106: acepta demo.json, que lleva fictitious true", () => {
    expect(validateDataset(demo, { requireFictitious: true })).toBe(demo);
  });

  it.each([
    ["sin el campo", (dataset) => { delete dataset.fictitious; }],
    ["con false", (dataset) => { dataset.fictitious = false; }],
    ["con el texto \"true\"", (dataset) => { dataset.fictitious = "true"; }],
  ])("TC-F1-106: rechaza el conjunto %s", (_label, change) => {
    const dataset = clone();
    change(dataset);

    expect(() => validateDataset(dataset, { requireFictitious: true })).toThrow(expect.objectContaining({ name: "DatasetValidationError", details: expect.stringContaining("fictitious") }));
  });

  it("TC-F1-106: sin la opción acepta el conjunto sin el campo", () => {
    const dataset = clone();
    delete dataset.fictitious;

    expect(() => validateDataset(dataset)).not.toThrow();
  });

  it("TC-F1-106: las variantes por SDL pasan con requireFictitious", () => {
    expect(() => validateDataset(t4k2q8m1zp, { requireFictitious: true })).not.toThrow();
    expect(() => validateDataset(t9q7w3r5xn, { requireFictitious: true })).not.toThrow();
  });
});

describe("país y fecha más reciente (5.5)", () => {
  it("TC-F1-171: getClients trae country y null si el conjunto no lo trae", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    expect((await getClients()).map((client) => client.country)).toEqual(["PA", "CR", "PA"]);

    const dataset = JSON.parse(JSON.stringify(demo));
    dataset.clients.forEach((client) => { delete client.country; });
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
    expect((await getClients()).map((client) => client.country)).toEqual([null, null, null]);
  });

  it("TC-F1-171: latestSourceDate es la mayor fecha de las fuentes, o null, sin cambiar el orden", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    const before = (await getRecommendations("c1")).recommendations;
    const byId = Object.fromEntries(before.map((item) => [item.id, item.latestSourceDate]));
    expect(byId.r01).toBe("2026-09-15");
    expect(byId.r02).toBe("2026-10-03");

    const dataset = JSON.parse(JSON.stringify(demo));
    dataset.recommendations.find((item) => item.id === "r05").sources.forEach((source) => { source.date = null; });
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
    const after = (await getRecommendations("c1")).recommendations;
    expect(after.find((item) => item.id === "r05").latestSourceDate).toBeNull();
    expect(after.map((item) => item.id)).toEqual(before.map((item) => item.id));
  });
});
