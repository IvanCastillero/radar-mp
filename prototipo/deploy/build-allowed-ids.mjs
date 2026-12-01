// Genera backend/src/allowed-ids.json (D-V14): por cada conjunto de SDL, los ids de sus clientes y
// propuestas. La Lambda solo acepta esos códigos e ids. Corra este script antes de `sam build`.
//
// Uso (desde prototipo/deploy):
//   node build-allowed-ids.mjs [--release] [carpeta]
// Sin carpeta lee ../web/datasets/sdl/*.json. Con --release (despliegue real) falla si encuentra los
// archivos de los códigos de prueba, que son públicos en el repositorio (D-V31). Cada conjunto se revisa con checkFictitiousDatasets
// (nombre con formato de código, validateDataset y "fictitious": true); si alguno falla, no escribe nada.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkFictitiousDatasets } from "../web/build/fictitious-datasets.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATASETS_DIR = path.resolve(here, "../web/datasets/sdl");
const DEFAULT_OUT_FILE = path.resolve(here, "../backend/src/allowed-ids.json");
// Códigos de prueba: públicos en el repositorio, no deben quedar válidos en un despliegue real (D-V31).
const TEST_CODE_FILES = ["T4K2Q8M1ZP.json", "T9Q7W3R5XN.json"];
// Mismo formato que valida la Lambda para recId y clientId.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * Lee los conjuntos de una carpeta y escribe la lista blanca.
 * @param {{ datasetsDir?: string, outFile?: string, release?: boolean }} [options] Con `release` true
 *   falla si hay un código de prueba.
 * @returns {Object<string, { recommendations: string[], clients: string[] }>} Lo que se escribió.
 * @throws {Error} Si no hay conjuntos o alguno incumple; el mensaje nombra el archivo.
 */
export function buildAllowedIds({ datasetsDir = DEFAULT_DATASETS_DIR, outFile = DEFAULT_OUT_FILE, release = false } = {}) {
  const fileNames = checkFictitiousDatasets(datasetsDir);
  const testFile = release ? fileNames.find((fileName) => TEST_CODE_FILES.includes(fileName)) : undefined;
  if (testFile) {
    throw new Error(`${testFile}: es un código de prueba y --release no lo admite; muévalo fuera de ${datasetsDir} antes de construir.`);
  }
  if (fileNames.length === 0) {
    throw new Error(`No hay conjuntos de SDL en ${datasetsDir}: agregue <CÓDIGO>.json con "fictitious": true.`);
  }
  const allowed = {};
  fileNames.forEach((fileName) => {
    const dataset = JSON.parse(fs.readFileSync(path.join(datasetsDir, fileName), "utf8"));
    const recommendations = dataset.recommendations.map((item) => item.id);
    const clients = dataset.clients.map((item) => item.id);
    if (![...recommendations, ...clients].every((id) => ID_PATTERN.test(id))) {
      throw new Error(`${fileName}: tiene ids que no cumplen ${ID_PATTERN}.`);
    }
    allowed[fileName.replace(/\.json$/, "")] = { recommendations, clients };
  });
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(allowed, null, 2)}\n`, "utf8");
  return allowed;
}

// Se ejecuta solo cuando se invoca como script, no al importarlo desde las pruebas.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const folder = args.find((arg) => !arg.startsWith("--"));
    const allowed = buildAllowedIds({ datasetsDir: folder ? path.resolve(folder) : undefined, release: args.includes("--release") });
    console.log(`allowed-ids.json escrito con ${Object.keys(allowed).length} código(s).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
