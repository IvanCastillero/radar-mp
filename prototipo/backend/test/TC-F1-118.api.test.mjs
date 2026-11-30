// TC-F1-118 (CA-V14): el contenido de la exportación (CSV y JSON) y el rechazo de otras acciones.
// La función que lo escribe en S3 se prueba en TC-F1-130; aquí se usa buildExport con lo que guardó la Lambda HTTP.
import assert from "node:assert/strict";
import test from "node:test";
import { buildExport } from "../src/export.mjs";
import { FIXED_NOW, makeLambda } from "./helpers.mjs";
import { makeExportHandler, seed } from "./export-helpers.mjs";

const HEADER = "row_type,sdl_code,item_id,value,reason,detail,occurred_at";

test("TC-F1-118: el CSV trae BOM, encabezado exacto, una fila por elemento y fórmulas neutralizadas", async () => {
  const { handler, store } = makeLambda();
  await seed(handler);
  const out = buildExport(await store.listAll(), "csv", FIXED_NOW);
  assert.equal(out.fileName, "radar-mp-export-2026-11-27-1530.csv");
  assert.ok(out.content.startsWith("﻿" + HEADER + "\r\n"));
  const lines = out.content.slice(1).split("\r\n");
  assert.equal(lines.at(-1), "");
  const rows = lines.slice(1, -1);
  // El contador de eventos (COUNTER#events) no es una fila de datos.
  assert.equal(rows.length, 6);
  const types = rows.map((row) => row.split(",")[0].replaceAll('"', "")).sort();
  assert.deepEqual(types, ["classification", "classification", "cost_adjustment", "cost_rating", "event", "search"]);
  assert.ok(out.content.includes(`"classification","T4K2Q8M1ZP","rec-01","incorrect","'=SUMA(A1)"`));
  assert.ok(out.content.includes(`"Motivo con ""comillas"", y coma"`));
  assert.ok(out.content.includes(`"cost_adjustment","T4K2Q8M1ZP","rec-01","probability;hourlyCost"`));
  assert.ok(out.content.includes(`"event","T9Q7W3R5XN","rec-09","classification_saved"`));
  assert.ok(out.content.includes(`"search","T4K2Q8M1ZP","cli-01","2026-11-27T15:30:00.000Z"`));
});

test("TC-F1-118: format json devuelve los elementos de la tabla", async () => {
  const { handler, store } = makeLambda();
  await seed(handler);
  const out = buildExport(await store.listAll(), "json", FIXED_NOW);
  assert.equal(out.fileName, "radar-mp-export-2026-11-27-1530.json");
  const items = JSON.parse(out.content);
  // Seis elementos de datos y el contador de eventos del código B.
  assert.equal(items.length, 7);
  assert.ok(items.every((item) => item.pk.startsWith("SDL#") && typeof item.sk === "string" && typeof item.expiresAt === "number"));
  assert.ok(items.some((item) => item.sk === "COUNTER#events" && item.count === 1));
});

test("TC-F1-118: otra acción o formato devuelve un error sin datos", async () => {
  const { handler } = makeLambda();
  await seed(handler);
  const { exportHandler, store, written } = makeExportHandler();
  Object.assign(store, { listAll: async () => [{ pk: "SDL#X", sk: "ANSWER#search#rec-01", searchedAt: "x" }] });
  for (const event of [{ action: "dump" }, { action: "export", format: "xml" }, { action: "export" }, {}, null]) {
    const out = await exportHandler(event, {});
    assert.equal(out.success, false);
    assert.equal(out.bucket, undefined);
    assert.equal(out.key, undefined);
    assert.ok(!JSON.stringify(out).includes("rec-01"));
  }
  assert.equal(written.length, 0);
});
