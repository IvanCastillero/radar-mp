// Exportación de lo guardado (D-V09): CSV o JSON. Solo la usa la invocación directa de la Lambda.

const CSV_HEADER = "row_type,sdl_code,item_id,value,reason,detail,occurred_at";

// Qué va en cada columna, por tipo de fila:
//
// | row_type        | item_id            | value                                  | reason | detail                               | occurred_at |
// |-----------------|--------------------|----------------------------------------|--------|--------------------------------------|-------------|
// | classification  | recId              | clasificación elegida                  | motivo | vacío                                | updatedAt   |
// | cost_rating     | recId              | calificación elegida                   | motivo | vacío                                | updatedAt   |
// | cost_adjustment | recId              | claves ajustadas, separadas por «;»    | vacío  | JSON de los pares ajustados          | updatedAt   |
// | search          | clientId           | searchedAt (cuándo se pulsó)           | vacío  | vacío                                | updatedAt   |
// | event           | recommendationId o | tipo del evento (por ejemplo tab_changed) | vacío | JSON con visitId y los campos propios | occurredAt |
// |                 | clientId, o vacío  |                                        |        | del tipo (tab, filter, value, fields)        |             |
//
// En `event`, `value` lleva el tipo porque row_type solo distingue «evento» de «respuesta»; el
// valor elegido de classification_saved y cost_rated queda dentro de `detail`.

const FORMULA_START = /^[=+\-@\t\r]/;

// Campo entre comillas; si empieza como fórmula se antepone apóstrofo (guía 9.6).
function toCsvField(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

const codeOf = (item) => item.pk.replace(/^SDL#/, "");

function toRow(item) {
  const code = codeOf(item);
  const [kind, subtype, id] = item.sk.split("#");
  if (kind === "EVENT") {
    const { type, visitId, tab, filter, clientId, recommendationId, value, fields } = item;
    const detail = { visitId };
    if (tab !== undefined) detail.tab = tab;
    if (filter !== undefined) detail.filter = filter;
    if (value !== undefined) detail.value = value;
    if (fields !== undefined) detail.fields = fields;
    return ["event", code, recommendationId ?? clientId ?? "", type, "", JSON.stringify(detail), item.occurredAt];
  }
  switch (subtype) {
    case "classification":
      return ["classification", code, id, item.classification, item.reason, "", item.updatedAt];
    case "costRating":
      return ["cost_rating", code, id, item.rating, item.reason, "", item.updatedAt];
    case "costAdjustment":
      return ["cost_adjustment", code, id, Object.keys(item.assumptions).join(";"), "", JSON.stringify(item.assumptions), item.updatedAt];
    case "search":
      return ["search", code, id, item.searchedAt, "", "", item.updatedAt];
    default:
      return null;
  }
}

const two = (n) => String(n).padStart(2, "0");

/** aaaa-mm-dd-hhmm en UTC, que es la zona del runtime de la Lambda. */
function stamp(date) {
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}-${two(date.getUTCHours())}${two(date.getUTCMinutes())}`;
}

/**
 * Arma el archivo de exportación.
 * @param {object[]} items Elementos tal como están en la tabla.
 * @param {"csv"|"json"} format
 * @param {Date} now Hora para el nombre del archivo.
 * @returns {{ fileName: string, content: string }}
 */
export function buildExport(items, format, now) {
  const base = `radar-mp-export-${stamp(now)}`;
  if (format === "json") {
    return { fileName: `${base}.json`, content: JSON.stringify(items, null, 2) };
  }
  const rows = items.map(toRow).filter(Boolean).map((row) => row.map(toCsvField).join(","));
  return { fileName: `${base}.csv`, content: `﻿${[CSV_HEADER, ...rows].join("\r\n")}\r\n` };
}
