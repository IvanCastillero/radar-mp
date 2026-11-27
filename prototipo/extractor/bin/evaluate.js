#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { evaluateRecall } from "../src/extraction/evaluate-recall.js";
import { InputError } from "../src/extraction/read-documents.js";

const USAGE = "Uso: node bin/evaluate.js --dataset <archivo> --reference <archivo>";

function parseArguments(args) {
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i];
    if ((name !== "--dataset" && name !== "--reference") || !args[i + 1]) throw new InputError(USAGE);
    options[name.slice(2)] = args[i + 1];
  }
  if (!options.dataset || !options.reference) throw new InputError(USAGE);
  return options;
}

function readJson(file, description) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new InputError(`No se pudo leer ${description} como JSON.`);
  }
}

function formatPercentage(found, total) {
  return `${Math.round((found / total) * 100)}% (${found} de ${total})`;
}

try {
  const { dataset: datasetFile, reference: referenceFile } = parseArguments(process.argv.slice(2));
  const dataset = readJson(datasetFile, "el conjunto de datos");
  const reference = readJson(referenceFile, "la lista de referencia");

  const isValidReference =
    Array.isArray(reference) && reference.every((entry) => typeof entry?.clientCode === "string" && typeof entry?.text === "string");
  if (!Array.isArray(dataset?.clients) || !Array.isArray(dataset?.recommendations) || !isValidReference) {
    throw new InputError("El conjunto de datos o la lista de referencia no tienen la forma esperada.");
  }

  const result = evaluateRecall(dataset, reference);
  if (result.total === 0) {
    console.log("La lista de referencia está vacía.");
  } else {
    // Solo porcentajes y conteos; los textos faltantes no se imprimen.
    console.log(`Cobertura global: ${formatPercentage(result.found, result.total)}`);
    for (const client of result.byClient) {
      console.log(`${client.clientCode}: ${formatPercentage(client.found, client.total)}, faltantes: ${client.missingCount}`);
    }
  }
} catch (error) {
  if (error instanceof InputError) {
    console.error(error.message);
    process.exitCode = 2;
  } else {
    console.error("Error inesperado al evaluar la cobertura.");
    process.exitCode = 1;
  }
}
