import fs from "node:fs";
import path from "node:path";
import { validateDataset } from "../src/api/mocks/radar-mp/validate-dataset.js";

// D-V03: el build solo publica conjuntos de datos ficticios. Los conjuntos por SDL viven en
// datasets/sdl/<CÓDIGO>.json y llegan a dist/data/sdl/ solo si pasan esta revisión.

const FILE_NAME_PATTERN = /^[A-Z0-9]{10,12}\.json$/;
const REQUEST_PATTERN = /^\/([A-Z0-9]{10,12}\.json)$/;
const PUBLIC_PREFIX = "data/sdl";

/**
 * Revisa los conjuntos por SDL de una carpeta: nombre con formato de código, JSON legible y
 * `validateDataset(..., { requireFictitious: true, requireCountry: true, requireSchemaVersion: 6 })`.
 * @param {string} dir Carpeta con los archivos `<CÓDIGO>.json` (por ejemplo, datasets/sdl).
 * @returns {string[]} Nombres de archivo `.json` revisados, en orden alfabético; vacía si no hay.
 * @throws {Error} Si un archivo incumple; el mensaje nombra el archivo, sin repetir su contenido.
 */
export function checkFictitiousDatasets(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const fileNames = fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  fileNames.forEach((fileName) => {
    if (!FILE_NAME_PATTERN.test(fileName)) {
      throw new Error(`${fileName}: el nombre debe ser el código del SDL (10 a 12 caracteres A-Z y 0-9) y .json.`);
    }
    let dataset;
    try {
      dataset = JSON.parse(fs.readFileSync(path.join(dir, fileName), "utf8"));
    } catch {
      throw new Error(`${fileName}: no es un JSON válido.`);
    }
    try {
      validateDataset(dataset, { requireFictitious: true, requireCountry: true, requireSchemaVersion: 6 });
    } catch (error) {
      throw new Error(`${fileName}: el conjunto no es válido o no está marcado como ficticio o no trae el país de cada cliente o no es de la versión 6 (${error.details || error.message}).`);
    }
  });
  return fileNames;
}

/**
 * Plugin de Vite de los conjuntos por SDL. En `build` revisa la carpeta (el build falla si algún
 * archivo incumple) y emite cada uno como data/sdl/<CÓDIGO>.json. En `serve` con modo sdl los
 * entrega desde la carpeta en /data/sdl/<CÓDIGO>.json, como lo haría el sitio publicado.
 * @param {{ dir: string, command: string, serveSdl: boolean }} options `command` es el de Vite
 *   ("build" o "serve"); `serveSdl` es verdadero con VITE_RADAR_DATASET=sdl.
 * @returns {import("vite").Plugin}
 */
export function fictitiousDatasetsPlugin({ dir, command, serveSdl }) {
  let fileNames = [];
  return {
    name: "radar-mp-fictitious-datasets",
    buildStart() {
      if (command === "build") {
        fileNames = checkFictitiousDatasets(dir);
      }
    },
    generateBundle() {
      fileNames.forEach((fileName) => {
        this.emitFile({
          type: "asset",
          fileName: `${PUBLIC_PREFIX}/${fileName}`,
          source: fs.readFileSync(path.join(dir, fileName)),
        });
      });
    },
    configureServer(server) {
      if (command !== "serve" || !serveSdl) {
        return;
      }
      server.middlewares.use(`/${PUBLIC_PREFIX}/`, (req, res, next) => {
        // Se ignora la cadena de búsqueda; el nombre debe cumplir el formato exacto del código,
        // así que ninguna ruta puede salir de la carpeta.
        const match = REQUEST_PATTERN.exec((req.url || "").split("?")[0]);
        const filePath = match ? path.join(dir, match[1]) : null;
        if (!filePath || !fs.existsSync(filePath)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(fs.readFileSync(filePath));
      });
    },
  };
}
