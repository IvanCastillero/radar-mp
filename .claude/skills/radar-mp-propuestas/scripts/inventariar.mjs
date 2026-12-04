#!/usr/bin/env node
// Inventario de la carpeta de entrada de una corrida de Radar MP.
// Uso: node inventariar.mjs <carpeta de entrada>
// Escribe el inventario en JSON por la salida estándar y los avisos por la salida de error.
// No lee el contenido de los documentos: solo nombres, tipos y tamaños.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, extname, basename } from "node:path";

const SOURCE_PREFIXES = ["MP", "IN", "SR", "CR"];
const TEXT_EXTENSIONS = [".txt", ".md", ".csv", ".json"];
const KNOWN_EXTENSIONS = [...TEXT_EXTENSIONS, ".pdf", ".docx", ".xlsx", ".xls"];
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
// Países de la versión 5.5 del portal (proto/03-spec.md, sección 13.2). Si la lista cambia (PA-V03),
// cambia también en radar-mp-sesion/scripts/lib/revisar.mjs.
const COUNTRY_CODES = ["CR", "DO", "GT", "HN", "NI", "PA", "SV"];

function main() {
  const inputDir = process.argv[2];
  if (!inputDir || !existsSync(inputDir)) {
    console.error("Uso: node inventariar.mjs <carpeta de entrada>");
    process.exit(2);
  }

  const warnings = [];
  const clientsPath = join(inputDir, "clientes.json");
  if (!existsSync(clientsPath)) {
    console.error(`Falta ${clientsPath}`);
    process.exit(1);
  }

  let clients;
  try {
    clients = JSON.parse(readFileSync(clientsPath, "utf8"));
  } catch {
    console.error("clientes.json no es un JSON válido");
    process.exit(1);
  }
  if (!Array.isArray(clients)) {
    console.error("clientes.json debe ser una lista");
    process.exit(1);
  }

  const seen = new Set();
  clients.forEach((client, index) => {
    if (!client || typeof client.id !== "string" || !ID_PATTERN.test(client.id)) {
      warnings.push(`clientes.json[${index}].id debe ser un texto con letras, números, guion o guion bajo`);
    } else if (seen.has(client.id)) {
      warnings.push(`clientes.json[${index}].id está repetido: ${client.id}`);
    }
    seen.add(client?.id);
    for (const field of ["name", "segment"]) {
      if (typeof client?.[field] !== "string" || client[field].trim() === "") {
        warnings.push(`clientes.json[${index}].${field} debe ser un texto no vacío`);
      }
    }
    if (client?.country === undefined) {
      warnings.push(`clientes.json[${index}].country falta: se llena en el paso 2 con el país de los informes`);
    } else if (!COUNTRY_CODES.includes(client.country)) {
      warnings.push(`clientes.json[${index}].country debe ser un código de la lista (${COUNTRY_CODES.join(", ")})`);
    }
  });

  const folders = readdirSync(inputDir).filter((name) => statSync(join(inputDir, name)).isDirectory());
  folders
    .filter((folder) => !seen.has(folder))
    .forEach((folder) => warnings.push(`La carpeta ${folder} no corresponde a ningún cliente de clientes.json; no se analiza`));

  const inventory = clients.map((client) => {
    const folder = join(inputDir, client.id);
    if (!existsSync(folder)) {
      warnings.push(`El cliente ${client.id} no tiene carpeta de documentos`);
      return { clientId: client.id, files: [], counts: { MP: 0, IN: 0, SR: 0, CR: 0 } };
    }
    const files = readdirSync(folder)
      .filter((name) => !name.startsWith("."))
      .filter((name) => statSync(join(folder, name)).isFile())
      .sort()
      .map((name) => describeFile(client.id, name, join(folder, name), warnings))
      .filter(Boolean);
    const counts = { MP: 0, IN: 0, SR: 0, CR: 0 };
    files.forEach((file) => {
      counts[file.type] += 1;
    });
    if (counts.MP === 0) {
      warnings.push(`El cliente ${client.id} no tiene informes de preventivo (MP_)`);
    }
    return { clientId: client.id, files, counts };
  });

  warnings.forEach((warning) => console.error(`AVISO: ${warning}`));
  process.stdout.write(`${JSON.stringify({ createdAt: new Date().toISOString(), clients: inventory, warnings }, null, 2)}\n`);
}

function describeFile(clientId, name, path, warnings) {
  const prefix = name.split("_")[0];
  if (!SOURCE_PREFIXES.includes(prefix) || !name.includes("_")) {
    warnings.push(`${clientId}/${name} no empieza con MP_, IN_, SR_ o CR_; no se analiza`);
    return null;
  }
  const extension = extname(name).toLowerCase();
  if (!KNOWN_EXTENSIONS.includes(extension)) {
    warnings.push(`${clientId}/${name} tiene una extensión no prevista (${extension || "sin extensión"}); revisar si se puede leer`);
  }
  const reference = basename(name, extname(name)).slice(prefix.length + 1);
  return {
    file: name,
    type: prefix,
    // En los informes, la referencia sale del nombre. En las bitácoras, cada ticket aporta la suya.
    reference: prefix === "MP" ? reference : null,
    extension,
    plainText: TEXT_EXTENSIONS.includes(extension),
    bytes: statSync(path).size,
  };
}

main();
