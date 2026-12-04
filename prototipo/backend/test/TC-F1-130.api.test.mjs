// TC-F1-130 (CA-V14): ExportFunction escribe el archivo en el bucket de exportaciones y devuelve { bucket, key }.
import assert from "node:assert/strict";
import test from "node:test";
import { createExportHandler } from "../src/export-handler.mjs";
import { buildExport } from "../src/export.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";
import { call, FIXED_NOW, httpEvent, makeLambda } from "./helpers.mjs";
import { makeExportHandler, seed } from "./export-helpers.mjs";

test("TC-F1-130: csv escribe el archivo con el contenido de TC-F1-118 y devuelve bucket y key", async () => {
  const { handler, store } = makeLambda();
  await seed(handler);
  const { exportHandler, written } = makeExportHandler({ store });
  const out = await exportHandler({ action: "export", format: "csv" }, { awsRequestId: "req-x" });
  assert.deepEqual(out, { bucket: "bucket-exportaciones-prueba", key: "radar-mp-export-2026-11-27-1530.csv" });
  assert.equal(written.length, 1);
  assert.equal(written[0].bucket, "bucket-exportaciones-prueba");
  assert.equal(written[0].key, out.key);
  assert.match(written[0].contentType, /^text\/csv/);
  assert.equal(written[0].body, buildExport(await store.listAll(), "csv", FIXED_NOW).content);
  assert.ok(written[0].body.startsWith("﻿"));
});

test("TC-F1-130: json escribe los elementos tal como están en la tabla", async () => {
  const { handler, store } = makeLambda();
  await seed(handler);
  const { exportHandler, written } = makeExportHandler({ store });
  const out = await exportHandler({ action: "export", format: "json" }, {});
  assert.equal(out.key, "radar-mp-export-2026-11-27-1530.json");
  assert.match(written[0].contentType, /^application\/json/);
  assert.equal(JSON.parse(written[0].body).length, 7);
});

test("TC-F1-130: una falla al escribir da una respuesta genérica sin detalle", async () => {
  const logs = [];
  const writer = { putObject: async () => { throw new Error("detalle-interno-centinela"); } };
  const exportHandler = createExportHandler({ store: createMemoryStore(), writer, bucket: "b", now: () => FIXED_NOW, log: (l) => logs.push(l) });
  const out = await exportHandler({ action: "export", format: "csv" }, {});
  assert.equal(out.success, false);
  assert.ok(!JSON.stringify(out).includes("centinela"));
  assert.ok(!logs.join("").includes("centinela"));
  assert.equal(JSON.parse(logs.at(-1)).level, "error");
});

test("TC-F1-130: sin bucket configurado no se puede armar", () => {
  assert.throws(() => createExportHandler({ store: createMemoryStore(), writer: { putObject: async () => {} }, bucket: "" }), /EXPORT_BUCKET/);
});

test("TC-F1-130: el handler HTTP con { action: \"export\" } no exporta", async () => {
  const { handler, store } = makeLambda();
  await seed(handler);
  const before = (await store.listAll()).length;
  const post = await call(handler, "POST", "/sdl/T4K2Q8M1ZP/events", { action: "export", format: "csv" });
  assert.equal(post.status, 400);
  assert.ok(!post.raw.includes("rec-01"));
  assert.equal((await call(handler, "GET", "/export")).status, 404);
  // Una invocación directa (sin forma de HTTP) tampoco exporta en la función HTTP.
  const direct = await handler({ action: "export", format: "csv" }, {});
  assert.equal(direct.statusCode, 400);
  assert.equal(direct.content, undefined);
  assert.equal(direct.fileName, undefined);
  assert.ok(!direct.body.includes("rec-01"));
  // Un evento HTTP con action en la raíz sigue siendo HTTP.
  const mixed = await handler({ ...httpEvent("GET", "/sdl/T4K2Q8M1ZP/answers"), action: "export", format: "csv" }, {});
  assert.equal(mixed.statusCode, 200);
  assert.equal(mixed.content, undefined);
  assert.equal((await store.listAll()).length, before);
});
