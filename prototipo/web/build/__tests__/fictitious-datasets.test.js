import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkFictitiousDatasets, fictitiousDatasetsPlugin } from "../fictitious-datasets.js";
import demo from "../../src/api/mocks/radar-mp/fixtures/demo.json";

// Cada caso trabaja en una carpeta temporal propia: nunca toca datasets/sdl.
let dir;

function writeDataset(fileName, dataset = demo) {
  fs.writeFileSync(path.join(dir, fileName), JSON.stringify(dataset));
}

function withoutMark() {
  const copy = JSON.parse(JSON.stringify(demo));
  delete copy.fictitious;
  return copy;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-mp-sdl-"));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("checkFictitiousDatasets", () => {
  it("TC-F1-107: con T4K2Q8M1ZP.json y T9Q7W3R5XN.json válidos devuelve los dos", () => {
    writeDataset("T9Q7W3R5XN.json");
    writeDataset("T4K2Q8M1ZP.json");

    expect(checkFictitiousDatasets(dir)).toEqual(["T4K2Q8M1ZP.json", "T9Q7W3R5XN.json"]);
  });

  it("TC-F1-170: falla nombrando el archivo si un conjunto no trae país", () => {
    const noCountry = JSON.parse(JSON.stringify(demo));
    delete noCountry.clients[0].country;
    writeDataset("T4K2Q8M1ZP.json");
    writeDataset("T9Q7W3R5XN.json", noCountry);

    expect(() => checkFictitiousDatasets(dir)).toThrow(/T9Q7W3R5XN\.json/);
  });

  it("TC-F1-170: los conjuntos reales de datasets/sdl que están en el repositorio traen país", () => {
    const sdlDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "datasets", "sdl");
    const read = (name) => JSON.parse(fs.readFileSync(path.join(sdlDir, name), "utf8"));

    expect(read("T4K2Q8M1ZP.json").clients.map((client) => client.country)).toEqual(["PA", "CR", "PA"]);
    expect(read("T9Q7W3R5XN.json").clients.map((client) => client.country)).toEqual(["GT", "SV", "GT"]);
  });

  it("TC-F1-107: con la carpeta vacía devuelve una lista vacía", () => {
    expect(checkFictitiousDatasets(dir)).toEqual([]);
  });

  it("TC-F1-107: si la carpeta no existe devuelve una lista vacía", () => {
    expect(checkFictitiousDatasets(path.join(dir, "no-existe"))).toEqual([]);
  });

  it("TC-F1-107: falla nombrando el archivo sin fictitious", () => {
    writeDataset("T4K2Q8M1ZP.json");
    writeDataset("T9Q7W3R5XN.json", withoutMark());

    expect(() => checkFictitiousDatasets(dir)).toThrow(/T9Q7W3R5XN\.json/);
  });

  it("TC-F1-107: falla nombrando el archivo que no pasa validateDataset", () => {
    writeDataset("T4K2Q8M1ZP.json", { ...demo, clients: "no es una lista" });

    expect(() => checkFictitiousDatasets(dir)).toThrow(/T4K2Q8M1ZP\.json/);
  });

  it("TC-F1-107: falla nombrando el archivo con JSON ilegible", () => {
    fs.writeFileSync(path.join(dir, "T4K2Q8M1ZP.json"), "{ no es json");

    expect(() => checkFictitiousDatasets(dir)).toThrow(/T4K2Q8M1ZP\.json/);
  });

  it.each(["t4k2q8m1zp.json", "ABC.json", "TST4K2.json", "ABCDEFGHIJKLM.json", "TST-4K.json"])(
    "TC-F1-107: falla nombrando el archivo con el nombre %s",
    (fileName) => {
      writeDataset(fileName);

      expect(() => checkFictitiousDatasets(dir)).toThrow(fileName);
    },
  );

  it("TC-F1-107: ignora lo que no es .json", () => {
    fs.writeFileSync(path.join(dir, "notas.txt"), "notas");
    writeDataset("T4K2Q8M1ZP.json");

    expect(checkFictitiousDatasets(dir)).toEqual(["T4K2Q8M1ZP.json"]);
  });

  it("los datasets de prueba de datasets/sdl pasan la revisión", () => {
    // Solo los dos del repositorio: los demás de la carpeta (ignorados por git) los genera otra sesión
    // y, desde la 5.5, el build exige que traigan país (D-V41).
    const realDir = path.resolve(__dirname, "../../datasets/sdl");
    ["T4K2Q8M1ZP.json", "T9Q7W3R5XN.json"].forEach((name) => fs.copyFileSync(path.join(realDir, name), path.join(dir, name)));

    expect(checkFictitiousDatasets(dir)).toEqual(["T4K2Q8M1ZP.json", "T9Q7W3R5XN.json"]);
  });
});

describe("fictitiousDatasetsPlugin en build", () => {
  it("TC-F1-107: emite cada archivo como data/sdl/<CÓDIGO>.json con su contenido original", () => {
    writeDataset("T4K2Q8M1ZP.json");
    writeDataset("T9Q7W3R5XN.json");
    const emitted = [];
    const plugin = fictitiousDatasetsPlugin({ dir, command: "build", serveSdl: false });

    plugin.buildStart.call({});
    plugin.generateBundle.call({ emitFile: (file) => emitted.push(file) });

    expect(emitted.map((file) => file.fileName)).toEqual(["data/sdl/T4K2Q8M1ZP.json", "data/sdl/T9Q7W3R5XN.json"]);
    expect(emitted.every((file) => file.type === "asset")).toBe(true);
    expect(JSON.parse(String(emitted[0].source))).toEqual(demo);
  });

  it("TC-F1-107: el build falla si algún archivo no trae fictitious", () => {
    writeDataset("T4K2Q8M1ZP.json", withoutMark());
    const plugin = fictitiousDatasetsPlugin({ dir, command: "build", serveSdl: false });

    expect(() => plugin.buildStart.call({})).toThrow(/T4K2Q8M1ZP\.json/);
  });

  it("TC-F1-107: fuera del build no revisa ni emite nada", () => {
    writeDataset("t4k2q8m1zp.json");
    const emitted = [];
    const plugin = fictitiousDatasetsPlugin({ dir, command: "serve", serveSdl: false });

    expect(() => plugin.buildStart.call({})).not.toThrow();
    plugin.generateBundle.call({ emitFile: (file) => emitted.push(file) });
    expect(emitted).toEqual([]);
  });
});

describe("fictitiousDatasetsPlugin en serve con modo sdl", () => {
  function createServer() {
    let handler;
    const server = { middlewares: { use: (route, fn) => { handler = (url) => runRequest(route, fn, url); } } };
    return { server, request: (url) => handler(url) };
  }

  // Simula a connect: la ruta se recorta de req.url antes de llamar al middleware.
  function runRequest(route, fn, url) {
    const res = { statusCode: 200, headers: {}, body: "", setHeader(name, value) { this.headers[name] = value; }, end(body) { this.body = body || ""; } };
    const relative = url.startsWith(route) ? url.slice(route.length - 1) : null;
    if (relative === null) {
      res.statusCode = 404;
      return res;
    }
    let passed = false;
    fn({ url: relative }, res, () => { passed = true; });
    if (passed) {
      res.statusCode = 404;
    }
    return res;
  }

  function startServer(serveSdl = true) {
    const { server, request } = createServer();
    const plugin = fictitiousDatasetsPlugin({ dir, command: "serve", serveSdl });
    plugin.configureServer(server);
    return request;
  }

  it("TC-F1-107: entrega /data/sdl/<CÓDIGO>.json desde la carpeta", () => {
    writeDataset("T4K2Q8M1ZP.json");

    const response = startServer()("/data/sdl/T4K2Q8M1ZP.json");

    expect(response.statusCode).toBe(200);
    expect(response.headers["Content-Type"]).toMatch(/application\/json/);
    expect(JSON.parse(response.body)).toEqual(demo);
  });

  it("TC-F1-107: responde 404 si el archivo no existe", () => {
    expect(startServer()("/data/sdl/ZZZZ9.json").statusCode).toBe(404);
  });

  it.each(["/data/sdl/../x.json", "/data/sdl/t4k2q8m1zp.json", "/data/sdl/ABC.json", "/data/sdl/T4K2Q8M1ZP.json.bak", "/data/sdl/T4K2Q8M1ZP%2F..json"])(
    "TC-F1-107: responde 404 con el nombre %s, aunque exista un archivo",
    (url) => {
      writeDataset("T4K2Q8M1ZP.json");

      expect(startServer()(url).statusCode).toBe(404);
    },
  );

  it("TC-F1-107: sin modo sdl no registra el middleware", () => {
    const use = vi.fn();
    fictitiousDatasetsPlugin({ dir, command: "serve", serveSdl: false }).configureServer({ middlewares: { use } });

    expect(use).not.toHaveBeenCalled();
  });
});
