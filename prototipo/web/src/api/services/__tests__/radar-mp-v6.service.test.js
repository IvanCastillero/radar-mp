import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import { resetMockStore, trackedEvents } from "api/mocks/radar-mp/mock-store.js";
import { validateDataset } from "api/mocks/radar-mp/validate-dataset.js";
import { getClients, getMe, getRecommendations, getServices, trackEvent } from "api/services/radar-mp.service.js";
import { formatServiceSource, pickServiceReading } from "views/radar-mp/helpers.js";
import { checkFictitiousDatasets } from "../../../../build/fictitious-datasets.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import t9q7w3r5xn from "../../../../datasets/sdl/T9Q7W3R5XN.json";

const clone = (value) => JSON.parse(JSON.stringify(value));
const V6 = { requireFictitious: true, requireCountry: true, requireSchemaVersion: 6 };

// Copia de demo.json como era hasta la 5.5: sin schemaVersion, sin product y sin services.
function demoV5() {
  const dataset = clone(demo);
  delete dataset.schemaVersion;
  dataset.recommendations.forEach((item) => { delete item.product; });
  dataset.clients.forEach((client) => { delete client.services; });
  return dataset;
}

function expectField(action, field) {
  expect(action).toThrow(expect.objectContaining({ name: "DatasetValidationError", details: expect.stringContaining(field) }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("versión del esquema y producto (v6)", () => {
  it("TC-F1-180: acepta un conjunto de la versión 5 y rechaza schemaVersion 7 y \"6\"", () => {
    expect(() => validateDataset(demoV5())).not.toThrow();
    expect(() => validateDataset({ ...demoV5(), schemaVersion: 5 })).not.toThrow();
    expectField(() => validateDataset({ ...demoV5(), schemaVersion: 7 }), "schemaVersion");
    expectField(() => validateDataset({ ...clone(demo), schemaVersion: "6" }), "schemaVersion");
  });

  it("TC-F1-180: con schemaVersion 6 rechaza producto ausente, de 1 y de 61 caracteres, y un cliente sin services", () => {
    const missing = clone(demo);
    delete missing.recommendations[0].product;
    const short = clone(demo);
    short.recommendations[1].product = "A";
    const long = clone(demo);
    long.recommendations[2].product = "A".repeat(61);
    const noServices = clone(demo);
    delete noServices.clients[0].services;

    expectField(() => validateDataset(missing), "recommendations[0].product");
    expectField(() => validateDataset(short), "recommendations[1].product");
    expectField(() => validateDataset(long), "recommendations[2].product");
    expectField(() => validateDataset(noServices), "clients[0].services");
  });

  it("TC-F1-180: acepta services vacío y un producto de 60 caracteres sin contar los espacios de los extremos", () => {
    const dataset = clone(demo);
    dataset.clients[0].services = [];
    dataset.recommendations[0].product = `  ${"A".repeat(60)}  `;

    expect(() => validateDataset(dataset)).not.toThrow();
  });

  it("TC-F1-180: en la versión 5 el producto es opcional, pero si viene cumple la regla", () => {
    const dataset = demoV5();
    dataset.recommendations[0].product = "A";

    expectField(() => validateDataset(dataset), "recommendations[0].product");
  });

  it("TC-F1-180: con requireSchemaVersion 6 rechaza un conjunto de la versión 5 aunque sea válido", () => {
    expect(() => validateDataset(demoV5())).not.toThrow();
    expectField(() => validateDataset(demoV5(), { requireSchemaVersion: 6 }), "schemaVersion");
    expectField(() => validateDataset({ ...demoV5(), schemaVersion: 5 }, { requireSchemaVersion: 6 }), "schemaVersion");
  });

  it("TC-F1-180: demo.json y los dos conjuntos de datasets/sdl son de la versión 6 y pasan", () => {
    [demo, t4k2q8m1zp, t9q7w3r5xn].forEach((dataset) => {
      expect(dataset.schemaVersion).toBe(6);
      expect(() => validateDataset(dataset, V6)).not.toThrow();
    });
    expect(demo.clients.some((client) => client.services.length === 0)).toBe(true);
  });

  it.each([["demo.json", demo], ["T4K2Q8M1ZP.json", t4k2q8m1zp], ["T9Q7W3R5XN.json", t9q7w3r5xn]])(
    "TC-F1-180: %s trae de 2 a 4 servicios por cliente (salvo el vacío de demo) y toda la cobertura de la sección 14.2",
    (_name, dataset) => {
      dataset.clients.forEach((client) => {
        if (client.services.length > 0) {
          expect(client.services.length).toBeGreaterThanOrEqual(2);
          expect(client.services.length).toBeLessThanOrEqual(4);
        }
        const products = new Set(dataset.recommendations.filter((item) => item.clientId === client.id).map((item) => item.product));
        expect(products.size).toBeGreaterThanOrEqual(2);
      });
      const all = dataset.clients.flatMap((client) => client.services);
      expect(all.some((service) => service.mp && service.log && pickServiceReading(service).kind === "log" && service.log.type === "CR")).toBe(true);
      expect(all.some((service) => service.mp && service.log && pickServiceReading(service).kind === "mp")).toBe(true);
      expect(all.some((service) => service.mp && !service.log)).toBe(true);
      expect(all.some((service) => !service.mp && service.log)).toBe(true);
    },
  );
});

describe("servicios del cliente (v6)", () => {
  const withServices = (services) => {
    const dataset = clone(demo);
    dataset.clients[0].services = services;
    return dataset;
  };
  const mp = { version: "9.2.0.4", date: "2026-09-15", reference: "MP-A-2026-09" };
  const log = { type: "CR", version: "9.3.0.5", date: "2026-10-20", reference: "CR-10482" };

  it.each([
    ["un servicio con mp y log en null", { product: "IBM MQ", mp: null, log: null }, "services[0]"],
    ["log.type IN", { product: "IBM MQ", mp, log: { ...log, type: "IN" } }, "services[0].log.type"],
    ["mp.date 2026-02-30", { product: "IBM MQ", mp: { ...mp, date: "2026-02-30" }, log: null }, "services[0].mp.date"],
    ["mp.date 2026-9-15", { product: "IBM MQ", mp: { ...mp, date: "2026-9-15" }, log: null }, "services[0].mp.date"],
    ["una versión de 41 caracteres", { product: "IBM MQ", mp: { ...mp, version: "v".repeat(41) }, log: null }, "services[0].mp.version"],
    ["una versión vacía", { product: "IBM MQ", mp: null, log: { ...log, version: "" } }, "services[0].log.version"],
    ["una referencia vacía", { product: "IBM MQ", mp: { ...mp, reference: " " }, log: null }, "services[0].mp.reference"],
    ["un campo notes en el servicio", { product: "IBM MQ", mp, log: null, notes: "texto" }, "services[0].notes"],
    ["un campo extra dentro de mp", { product: "IBM MQ", mp: { ...mp, extra: 1 }, log: null }, "services[0].mp.extra"],
    ["un producto de 1 carácter", { product: "A", mp, log: null }, "services[0].product"],
    ["mp ausente", { product: "IBM MQ", log }, "services[0].mp"],
  ])("TC-F1-181: rechaza %s con el campo en el mensaje", (_label, service, field) => {
    expectField(() => validateDataset(withServices([service])), field);
  });

  it.each([
    ["con otra capitalización", "IBM MQ", "ibm mq"],
    ["sin acentos", "Clúster de base", "CLUSTER DE BASE"],
  ])("TC-F1-181: rechaza dos servicios con el mismo producto %s", (_label, first, second) => {
    const dataset = withServices([{ product: first, mp, log: null }, { product: second, mp, log: null }]);

    expectField(() => validateDataset(dataset), "services[1].product");
  });

  it("TC-F1-181: acepta el mismo producto en dos clientes distintos", () => {
    const dataset = clone(demo);
    dataset.clients[0].services = [{ product: "IBM MQ", mp, log: null }];
    dataset.clients[1].services = [{ product: "IBM MQ", mp: null, log }];

    expect(() => validateDataset(dataset)).not.toThrow();
  });
});

describe("enlace del SDL y build exigen la versión 6 (v6)", () => {
  function stubFetch(files) {
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      const match = /^\/data\/sdl\/([A-Z0-9]{10,12})\.json$/.exec(String(url));
      const body = match ? files[match[1]] : undefined;
      return { ok: body !== undefined, status: body === undefined ? 403 : 200, json: async () => body };
    }));
  }

  it("TC-F1-182: un conjunto válido de la versión 5 da linkStatus invalid y T4K2Q8M1ZP sigue valid", async () => {
    const v5 = demoV5();
    v5.fictitious = true;
    stubFetch({ T4K2Q8M1ZP: t4k2q8m1zp, ABCDEFGHIJ: v5 });

    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=ABCDEFGHIJ" });
    expect((await getMe()).linkStatus).toBe("invalid");

    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });
    expect((await getMe()).linkStatus).toBe("valid");
  });

  it("TC-F1-182: checkFictitiousDatasets rechaza un archivo de la versión 5, nombrándolo", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-mp-sdl-v6-"));
    try {
      const v5 = demoV5();
      fs.writeFileSync(path.join(dir, "T4K2Q8M1ZP.json"), JSON.stringify(demo));
      fs.writeFileSync(path.join(dir, "T9Q7W3R5XN.json"), JSON.stringify(v5));

      expect(() => checkFictitiousDatasets(dir)).toThrow(/T9Q7W3R5XN\.json/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("pickServiceReading y formatServiceSource (v6)", () => {
  const mp = (date) => ({ version: "1", date, reference: "MP-A-2026-09" });
  const log = (date) => ({ type: "CR", version: "2", date, reference: "CR-10482" });

  it("TC-F1-183: manda la bitácora solo si su fecha es posterior a la del MP", () => {
    expect(pickServiceReading({ mp: mp("2026-09-15"), log: log("2026-10-20") })).toEqual({ kind: "log", ...log("2026-10-20") });
    expect(pickServiceReading({ mp: mp("2026-09-15"), log: log("2026-08-01") }).kind).toBe("mp");
    expect(pickServiceReading({ mp: mp("2026-09-15"), log: log("2026-09-15") }).kind).toBe("mp");
    expect(pickServiceReading({ mp: mp("2026-09-15"), log: null })).toEqual({ kind: "mp", ...mp("2026-09-15") });
    expect(pickServiceReading({ mp: null, log: log("2026-01-01") }).kind).toBe("log");
  });

  it("TC-F1-183: no cambia el servicio de entrada", () => {
    const service = { product: "IBM MQ", mp: mp("2026-09-15"), log: log("2026-10-20") };
    const before = clone(service);

    pickServiceReading(service);

    expect(service).toEqual(before);
  });

  it("TC-F1-183: da los textos de la fuente que manda", () => {
    expect(formatServiceSource({ kind: "mp", type: undefined, reference: "MP-A-2026-09", date: "2026-09-15" })).toBe("MP de septiembre de 2026 (MP-A-2026-09)");
    expect(formatServiceSource({ kind: "log", type: "CR", reference: "CR-10482", date: "2026-10-20" })).toBe("CR del 2026-10-20 en la bitácora (CR-10482)");
    expect(formatServiceSource({ kind: "log", type: "SR", reference: "SR-1", date: "2026-01-31" })).toBe("SR del 2026-01-31 en la bitácora (SR-1)");
  });

  it("TC-F1-183: el mes no depende de la zona horaria", () => {
    const original = process.env.TZ;
    process.env.TZ = "America/Panama";
    try {
      expect(formatServiceSource({ kind: "mp", reference: "MP-X", date: "2026-01-01" })).toBe("MP de enero de 2026 (MP-X)");
      expect(formatServiceSource({ kind: "mp", reference: "MP-X", date: "2026-12-31" })).toBe("MP de diciembre de 2026 (MP-X)");
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });
});

describe("service con servicios y producto (v6)", () => {
  const useDemo = () => resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });

  it("TC-F1-184: getServices de c1 trae el cliente y los servicios por producto, con la lectura que manda", async () => {
    useDemo();
    const result = await getServices("c1");

    expect(result.clientName).toBe("Cliente Alfa");
    const products = result.services.map((service) => service.product);
    expect(products).toEqual([...products].sort((a, b) => a.localeCompare(b, "es")));
    expect(products.length).toBe(demo.clients[0].services.length);
    result.services.forEach((service) => {
      const raw = demo.clients[0].services.find((item) => item.product === service.product);
      const reading = pickServiceReading(raw);
      expect(service).toEqual({
        product: raw.product,
        version: reading.version,
        updatedAt: reading.date,
        source: { kind: reading.kind, type: reading.kind === "log" ? reading.type : "MP", reference: reading.reference, date: reading.date },
      });
    });
    expect(result.services.some((service) => service.source.kind === "log" && service.source.type === "CR")).toBe(true);
    expect(result.services.some((service) => service.source.kind === "mp")).toBe(true);
  });

  it("TC-F1-184: getServices del cliente con services vacío da lista vacía y el de uno inexistente da 404", async () => {
    useDemo();
    const emptyId = demo.clients.find((client) => client.services.length === 0).id;

    expect((await getServices(emptyId)).services).toEqual([]);
    await expect(getServices("no-existe")).rejects.toMatchObject({ status: 404, apiMessage: "El cliente no existe." });
  });

  it("TC-F1-184: getServices sin services en el conjunto da lista vacía", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset: demoV5() });

    expect((await getServices("c1")).services).toEqual([]);
  });

  it("TC-F1-184: getClients trae hasServices true con demo.json y false con un conjunto de la versión 5", async () => {
    useDemo();
    expect((await getClients()).map((client) => client.hasServices)).toEqual([true, true, true]);

    resetMockStore({ latencyMs: 0, scenario: "normal", dataset: demoV5() });
    expect((await getClients()).map((client) => client.hasServices)).toEqual([false, false, false]);
  });

  it("TC-F1-184: getRecommendations trae product recortado, y null con un conjunto de la versión 5", async () => {
    const dataset = clone(demo);
    dataset.recommendations[0].product = "  IBM MQ  ";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
    const { recommendations } = await getRecommendations("c1");
    expect(recommendations.find((item) => item.id === "r01").product).toBe("IBM MQ");
    expect(recommendations.every((item) => typeof item.product === "string")).toBe(true);

    resetMockStore({ latencyMs: 0, scenario: "normal", dataset: demoV5() });
    expect((await getRecommendations("c1")).recommendations.every((item) => item.product === null)).toBe(true);
  });
});

describe("eventos de la versión 6", () => {
  it("TC-F1-184: services_opened guarda solo clientId y filter_changed acepta product", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    await trackEvent("services_opened", { clientId: "c1", product: "IBM MQ" });
    await trackEvent("filter_changed", { tab: "propuestas", filter: "product", value: "selected" });

    expect(trackedEvents[0]).toMatchObject({ type: "services_opened", clientId: "c1" });
    expect(trackedEvents[0]).not.toHaveProperty("product");
    expect(trackedEvents[1]).toMatchObject({ type: "filter_changed", tab: "propuestas", filter: "product", value: "selected" });
  });
});
