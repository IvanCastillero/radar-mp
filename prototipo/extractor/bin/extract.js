#!/usr/bin/env node
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildDataset } from "../src/extraction/build-dataset.js";
import { InputError, readDocuments } from "../src/extraction/read-documents.js";

const USAGE = "Uso: node bin/extract.js --input <carpeta> --output <archivo>";

function parseArguments(args) {
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i];
    if ((name !== "--input" && name !== "--output") || !args[i + 1]) throw new InputError(USAGE);
    options[name.slice(2)] = args[i + 1];
  }
  if (!options.input || !options.output) throw new InputError(USAGE);
  return options;
}

// Escribe en un .part y renombra para no dejar un JSON a medias.
function writeOutput(outputFile, dataset) {
  const partialFile = `${outputFile}.part`;
  try {
    mkdirSync(dirname(outputFile), { recursive: true });
    writeFileSync(partialFile, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
    renameSync(partialFile, outputFile);
  } finally {
    rmSync(partialFile, { force: true });
  }
}

try {
  const { input, output } = parseArguments(process.argv.slice(2));
  const dataset = buildDataset(readDocuments(input));
  writeOutput(output, dataset);

  // Solo conteos: los documentos son información confidencial.
  const statusCounts = { processed: 0, noRecommendations: 0, unreadable: 0 };
  for (const document of dataset.documents) statusCounts[document.status] += 1;
  console.log(`Documentos: ${dataset.documents.length}`);
  console.log(`Recomendaciones: ${dataset.recommendations.length}`);
  for (const [status, count] of Object.entries(statusCounts)) console.log(`Documentos ${status}: ${count}`);
} catch (error) {
  if (error instanceof InputError) {
    console.error(error.message);
    process.exitCode = 2;
  } else {
    // Sin detalle técnico ni rutas en consola.
    console.error("Error inesperado al extraer las recomendaciones.");
    process.exitCode = 1;
  }
}
