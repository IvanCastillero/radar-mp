// TC-F1-132 (CA-V21): build-allowed-ids.mjs genera la lista blanca de D-V14 a partir de los conjuntos.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildAllowedIds } from "../../deploy/build-allowed-ids.mjs";
import { parseAllowedIds } from "../src/radar-mp.validation.mjs";

const datasetsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/datasets/sdl");
const readDataset = (code) => JSON.parse(fs.readFileSync(path.join(datasetsDir, `${code}.json`), "utf8"));

// Carpeta temporal con los archivos indicados; se borra al terminar la prueba.
function withTempDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-ids-"));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const writeJson = (dir, name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value));

test("TC-F1-132: escribe el JSON de D-V14 con los ids de cada conjunto", () => withTempDir((dir) => {
  const a = readDataset("T4K2Q8M1ZP");
  const b = readDataset("T9Q7W3R5XN");
  writeJson(dir, "T4K2Q8M1ZP.json", a);
  writeJson(dir, "T9Q7W3R5XN.json", b);
  const outFile = path.join(dir, "salida", "allowed-ids.json");

  const result = buildAllowedIds({ datasetsDir: dir, outFile });
  assert.deepEqual(Object.keys(result).sort(), ["T4K2Q8M1ZP", "T9Q7W3R5XN"]);
  const written = JSON.parse(fs.readFileSync(outFile, "utf8"));
  assert.deepEqual(written, result);
  assert.deepEqual(written.T4K2Q8M1ZP, { recommendations: a.recommendations.map((r) => r.id), clients: a.clients.map((c) => c.id) });
  assert.deepEqual(written.T9Q7W3R5XN.clients, b.clients.map((c) => c.id));
  // Lo que escribe lo acepta la Lambda al arrancar.
  assert.doesNotThrow(() => parseAllowedIds(written));
}));

test("TC-F1-132: falla nombrando el archivo con un conjunto sin fictitious", () => withTempDir((dir) => {
  const { fictitious, ...withoutFlag } = readDataset("T4K2Q8M1ZP");
  assert.equal(fictitious, true);
  writeJson(dir, "T9Q7W3R5XN.json", readDataset("T9Q7W3R5XN"));
  writeJson(dir, "T4K2Q8M1ZP.json", withoutFlag);
  const outFile = path.join(dir, "allowed-ids.json");
  assert.throws(() => buildAllowedIds({ datasetsDir: dir, outFile }), /T4K2Q8M1ZP\.json/);
  assert.equal(fs.existsSync(outFile), false, "no debe dejar un archivo a medias");
}));

test("TC-F1-132: falla nombrando el archivo con un nombre que no es un código", () => withTempDir((dir) => {
  writeJson(dir, "TST4K2.json", readDataset("T4K2Q8M1ZP"));
  const outFile = path.join(dir, "allowed-ids.json");
  assert.throws(() => buildAllowedIds({ datasetsDir: dir, outFile }), /TST4K2\.json/);
  assert.equal(fs.existsSync(outFile), false);
}));

test("TC-F1-132: una carpeta sin conjuntos o inexistente falla", () => withTempDir((dir) => {
  const outFile = path.join(dir, "allowed-ids.json");
  assert.throws(() => buildAllowedIds({ datasetsDir: dir, outFile }), /No hay conjuntos/);
  assert.throws(() => buildAllowedIds({ datasetsDir: path.join(dir, "no-existe"), outFile }), /No hay conjuntos/);
}));
