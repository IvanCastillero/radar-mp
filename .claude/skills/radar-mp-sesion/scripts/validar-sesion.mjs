#!/usr/bin/env node
// Revisa un session.json ya armado y, si se pide, lo copia al portal.
//
// Uso:
//   node validar-sesion.mjs <session.json> [--nombres <archivo>] [--validador <ruta>]
//                           [--copiar-al-portal] [--reemplazar] [--ficticio]
//
// --ficticio exige "fictitious": true (conjuntos por SDL). Siempre se exige el país y el esquema 6.
// --copiar-al-portal copia el archivo a prototipo/web/src/api/mocks/radar-mp/fixtures/session.json
// (fuera de git). Si ya existe, solo lo reemplaza con --reemplazar.

import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { PORTAL_FIXTURE, readNames, runChecks, summarize } from "./lib/revisar.mjs";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      nombres: { type: "string" },
      validador: { type: "string" },
      "copiar-al-portal": { type: "boolean", default: false },
      reemplazar: { type: "boolean", default: false },
      ficticio: { type: "boolean", default: false },
    },
  });
  const sessionPath = positionals[0];
  if (!sessionPath || !existsSync(sessionPath)) {
    console.error("Uso: node validar-sesion.mjs <session.json> [--copiar-al-portal] [--reemplazar]");
    process.exit(2);
  }

  let dataset;
  try {
    dataset = JSON.parse(readFileSync(sessionPath, "utf8"));
  } catch {
    console.error("ERROR: el archivo no es un JSON válido");
    process.exit(1);
  }

  const ok = await runChecks(dataset, {
    names: readNames(values.nombres),
    validatorPath: values.validador,
    validatorOptions: { requireFictitious: values.ficticio },
  });
  if (!ok) {
    process.exit(1);
  }
  console.table(summarize(dataset));

  if (values["copiar-al-portal"]) {
    if (existsSync(PORTAL_FIXTURE) && !values.reemplazar) {
      console.error(`ERROR: ya existe ${PORTAL_FIXTURE}. Usar --reemplazar para sobrescribirlo.`);
      process.exit(1);
    }
    copyFileSync(sessionPath, PORTAL_FIXTURE);
    console.error(`Copiado a ${PORTAL_FIXTURE}`);
  }
}

main();
