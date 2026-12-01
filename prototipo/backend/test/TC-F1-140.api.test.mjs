// TC-F1-140 (CA-V25): build-allowed-ids.mjs --release rechaza los códigos de prueba (D-V31).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildAllowedIds } from "../../deploy/build-allowed-ids.mjs";

const datasetsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/datasets/sdl");
const readDataset = (code) => JSON.parse(fs.readFileSync(path.join(datasetsDir, `${code}.json`), "utf8"));

function withTempDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-release-"));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const writeJson = (dir, name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value));

test("TC-F1-140: release true con un código de prueba falla nombrando el archivo y no escribe", () => withTempDir((dir) => {
  for (const code of ["T4K2Q8M1ZP", "T9Q7W3R5XN"]) {
    const sub = fs.mkdtempSync(path.join(dir, "c-"));
    writeJson(sub, `${code}.json`, readDataset(code));
    const outFile = path.join(sub, "allowed-ids.json");
    assert.throws(() => buildAllowedIds({ datasetsDir: sub, outFile, release: true }), new RegExp(`${code}\\.json`));
    assert.equal(fs.existsSync(outFile), false);
  }
}));

test("TC-F1-140: release false lo incluye", () => withTempDir((dir) => {
  writeJson(dir, "T4K2Q8M1ZP.json", readDataset("T4K2Q8M1ZP"));
  // El archivo de salida va en otra carpeta: dentro de la de conjuntos se leería como un conjunto más.
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-release-out-"));
  try {
    const result = buildAllowedIds({ datasetsDir: dir, outFile: path.join(outDir, "out.json"), release: false });
    assert.deepEqual(Object.keys(result), ["T4K2Q8M1ZP"]);
    // Sin la opción, el comportamiento es el de la 5.1.
    assert.deepEqual(Object.keys(buildAllowedIds({ datasetsDir: dir, outFile: path.join(outDir, "out2.json") })), ["T4K2Q8M1ZP"]);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}));

test("TC-F1-140: release true con códigos que no son de prueba escribe el archivo", () => withTempDir((dir) => {
  writeJson(dir, "R7M3K9X2QD.json", readDataset("T4K2Q8M1ZP"));
  const outFile = path.join(dir, "allowed-ids.json");
  const result = buildAllowedIds({ datasetsDir: dir, outFile, release: true });
  assert.deepEqual(Object.keys(result), ["R7M3K9X2QD"]);
  assert.ok(fs.existsSync(outFile));
}));
