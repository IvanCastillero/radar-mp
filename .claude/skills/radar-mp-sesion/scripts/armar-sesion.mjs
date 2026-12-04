#!/usr/bin/env node
// Arma el session.json de Radar MP a partir de los análisis por cliente del skill radar-mp-propuestas.
//
// Uso:
//   node armar-sesion.mjs --corrida <carpeta> [--anterior <session.json>] [--sdl "<nombre>"]
//                         [--nombres <archivo>] [--fecha <ISO 8601>] [--validador <ruta>]
//                         [--supuestos <archivo>] [--ficticio] [--salida <archivo>]
//
// --supuestos agrega costAssumptions (tabla de la calculadora) tomada de un JSON que la tenga en la raíz
// o en el campo costAssumptions. --ficticio marca el conjunto con "fictitious": true y exige esa marca
// al validar (conjuntos por SDL de la versión 5.2 del portal).
// Lee <corrida>/entrada/clientes.json y <corrida>/trabajo/analisis/*.json.
// Escribe <corrida>/salida/session.json solo si pasa la revisión de datos personales y el validador del portal.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { PROJECT_ROOT, readNames, runChecks, summarize } from "./lib/revisar.mjs";

const CRITERION_FILE = resolve(PROJECT_ROOT, ".claude/skills/radar-mp-propuestas/references/criterio.md");
const DEFAULT_SDL = "SDL de prueba";
// Esquema 6 del portal (proto/03-spec.md, sección 14): product en cada propuesta y services en cada cliente.
const SCHEMA_VERSION = 6;

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

const readJson = (path, label) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fail(`${label} no existe o no es un JSON válido: ${path}`);
  }
};

/**
 * Campos del cliente que pasan al portal. country es obligatorio desde la versión 5.5 (lo revisa
 * runChecks); hourlyCost es opcional (calculadora de la versión 5.2).
 */
function clientFields(client) {
  return {
    id: client.id,
    name: client.name,
    segment: client.segment,
    ...(client.country !== undefined ? { country: client.country } : {}),
    ...(client.hourlyCost !== undefined ? { hourlyCost: client.hourlyCost } : {}),
  };
}

/**
 * Inventario de servicios del cliente (esquema 6): solo los campos del contrato, en el orden del
 * análisis. Las reglas (lecturas, fechas, repetidos) las revisa runChecks.
 */
function serviceFields(services) {
  const reading = (value, withType) => {
    if (!value) {
      return null;
    }
    return {
      ...(withType ? { type: value.type } : {}),
      version: value.version,
      date: value.date,
      reference: value.reference,
    };
  };
  return services.map((service) => ({
    product: service.product,
    mp: reading(service.mp, false),
    log: reading(service.log, true),
  }));
}

/** Toma el texto del bloque de código de la sección «Texto de `criterion`». */
function readCriterion() {
  const content = readFileSync(CRITERION_FILE, "utf8");
  const section = content.split("## Texto de `criterion`")[1] || "";
  const match = section.match(/```text\n([\s\S]*?)\n```/);
  if (!match) {
    fail(`No se encontró el texto de criterion en ${CRITERION_FILE}`);
  }
  return match[1].trim();
}

function loadAnalyses(folder, clientIds) {
  if (!existsSync(folder)) {
    fail(`No existe la carpeta de análisis ${folder}`);
  }
  const analyses = new Map();
  readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .forEach((name) => {
      const analysis = readJson(join(folder, name), name);
      if (!clientIds.has(analysis.clientId)) {
        fail(`${name}: clientId ${analysis.clientId} no está en clientes.json`);
      }
      if (analyses.has(analysis.clientId)) {
        fail(`Hay dos análisis para el cliente ${analysis.clientId}`);
      }
      if (!Array.isArray(analysis.proposals)) {
        fail(`${name}: proposals debe ser una lista`);
      }
      analyses.set(analysis.clientId, analysis);
    });
  return analyses;
}

/**
 * Siguiente id libre del cliente con la forma <clientId>-rNN. Salta los ids de la sesión anterior,
 * aunque esa propuesta ya no exista, para no reutilizar un id con otro significado.
 */
function nextIdFactory(clientId, usedIds, reservedIds) {
  let counter = 0;
  return () => {
    let id;
    do {
      counter += 1;
      id = `${clientId}-r${String(counter).padStart(2, "0")}`;
    } while (usedIds.has(id) || reservedIds.has(id));
    usedIds.add(id);
    return id;
  };
}

function buildRecommendations(clientId, analysis, previous, usedIds) {
  const previousOfClient = new Map(
    (previous?.recommendations || []).filter((item) => item.clientId === clientId).map((item) => [item.id, item]),
  );
  // Primera búsqueda del cliente: todas sus propuestas son nuevas.
  const hasPreviousSearch =
    previousOfClient.size > 0 || Boolean(previous?.clients?.find((client) => client.id === clientId)?.lastSearchAt);
  const nextId = nextIdFactory(clientId, usedIds, new Set(previousOfClient.keys()));
  const keys = new Set();

  return analysis.proposals.map((proposal, index) => {
    const label = `${clientId}.proposals[${index}]`;
    if (keys.has(proposal.key)) {
      fail(`${label}: key repetida (${proposal.key})`);
    }
    keys.add(proposal.key);

    let id;
    if (proposal.previousId) {
      if (!previousOfClient.has(proposal.previousId)) {
        fail(`${label}: previousId ${proposal.previousId} no existe en la sesión anterior para ${clientId}`);
      }
      if (usedIds.has(proposal.previousId)) {
        fail(`${label}: previousId ${proposal.previousId} ya lo usa otra propuesta`);
      }
      id = proposal.previousId;
      usedIds.add(id);
    } else {
      id = nextId();
    }

    return {
      id,
      clientId,
      priority: proposal.priority,
      priorityReason: proposal.priorityReason,
      ...(proposal.riskCategory ? { riskCategory: proposal.riskCategory } : {}),
      product: proposal.product,
      text: proposal.text,
      risk: proposal.risk,
      isNew: hasPreviousSearch ? !proposal.previousId : true,
      sources: (proposal.sources || []).map(({ type, reference, date }) => ({ type, reference, date: date ?? null })),
    };
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      corrida: { type: "string" },
      anterior: { type: "string" },
      sdl: { type: "string", default: DEFAULT_SDL },
      nombres: { type: "string" },
      fecha: { type: "string" },
      validador: { type: "string" },
      supuestos: { type: "string" },
      ficticio: { type: "boolean", default: false },
      salida: { type: "string" },
    },
  });
  if (!values.corrida) {
    fail("Falta --corrida <carpeta>");
  }

  const runDir = resolve(values.corrida);
  const clients = readJson(join(runDir, "entrada/clientes.json"), "clientes.json");
  const clientIds = new Set(clients.map((client) => client.id));
  const analyses = loadAnalyses(join(runDir, "trabajo/analisis"), clientIds);
  const previous = values.anterior ? readJson(values.anterior, "La sesión anterior") : null;
  const generatedAt = values.fecha || new Date().toISOString();
  if (Number.isNaN(Date.parse(generatedAt))) {
    fail("--fecha debe ser una fecha ISO 8601");
  }

  const usedIds = new Set();
  const recommendations = [];
  const outputClients = clients.map((client) => {
    const previousClient = previous?.clients?.find((item) => item.id === client.id);
    const analysis = analyses.get(client.id);
    if (analysis) {
      if (!Array.isArray(analysis.services)) {
        fail(`El análisis de ${client.id} no trae services (esquema 6). Si ningún documento dice versiones, va una lista vacía.`);
      }
      recommendations.push(...buildRecommendations(client.id, analysis, previous, usedIds));
      return { ...clientFields(client), services: serviceFields(analysis.services), lastSearchAt: generatedAt };
    }
    // Cliente sin análisis en esta corrida: conserva lo que tenía en la sesión anterior.
    console.error(`AVISO: el cliente ${client.id} no tiene análisis en esta corrida; se conserva lo de la sesión anterior`);
    const kept = (previous?.recommendations || []).filter((item) => item.clientId === client.id);
    kept.forEach((item) => usedIds.add(item.id));
    recommendations.push(...kept);
    return {
      ...clientFields(client),
      services: serviceFields(previousClient?.services || []),
      lastSearchAt: previousClient?.lastSearchAt ?? null,
    };
  });

  const dataset = {
    schemaVersion: SCHEMA_VERSION,
    ...(values.ficticio ? { fictitious: true } : {}),
    generatedAt,
    criterion: readCriterion(),
    sdl: { displayName: values.sdl },
    clients: outputClients,
    recommendations,
  };
  if (values.supuestos) {
    const source = readJson(values.supuestos, "El archivo de supuestos");
    dataset.costAssumptions = source.costAssumptions ?? source;
  }

  const ok = await runChecks(dataset, {
    names: readNames(values.nombres),
    validatorPath: values.validador,
    validatorOptions: { requireFictitious: values.ficticio },
  });
  if (!ok) {
    fail("No se escribió session.json. Corregir los análisis y volver a armar.");
  }

  const outputPath = values.salida ? resolve(values.salida) : join(runDir, "salida", "session.json");
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(dataset, null, 2)}\n`);
  console.error(`Escrito ${outputPath}`);
  console.table(summarize(dataset));
}

main();
