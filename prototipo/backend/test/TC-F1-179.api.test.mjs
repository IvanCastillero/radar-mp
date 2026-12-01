// TC-F1-179 (CA-V37): evento filter_changed (revisión 5.5, D-V43); solo combinaciones que el portal envía.
import assert from "node:assert/strict";
import test from "node:test";
import { buildExport } from "../src/export.mjs";
import { call, FIXED_NOW, makeLambda, VISIT_ID } from "./helpers.mjs";

const path = "/sdl/T4K2Q8M1ZP/events";
const SENTINEL = "valor-centinela-xyz";
const common = { type: "filter_changed", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };

test("TC-F1-179: acepta las combinaciones válidas", async () => {
  const valid = [
    ["clientes", "name", "text"], ["clientes", "name", "empty"],
    ["clientes", "country", "all"], ["clientes", "country", "PA"],
    ["clientes", "country", "CR"], ["clientes", "country", "DO"], ["clientes", "country", "GT"],
    ["clientes", "country", "HN"], ["clientes", "country", "NI"], ["clientes", "country", "SV"],
    ["propuestas", "priority", "all"], ["propuestas", "priority", "high"],
    ["propuestas", "priority", "medium"], ["propuestas", "priority", "low"],
    ["propuestas", "sort", "priority"], ["propuestas", "sort", "newest"], ["propuestas", "sort", "oldest"],
  ];
  for (const [tab, filter, value] of valid) {
    const { handler } = makeLambda();
    const r = await call(handler, "POST", path, { ...common, tab, filter, value });
    assert.equal(r.status, 200, `${tab}/${filter}/${value}`);
  }
});

test("TC-F1-179: rechaza con 400, nombra el campo y no repite el valor", async () => {
  const invalid = [
    [{ tab: "clientes", filter: "sort", value: "newest" }, "filter"],
    [{ tab: "propuestas", filter: "country", value: "PA" }, "filter"],
    [{ tab: "clientes", filter: "country", value: "XX" }, "value"],
    [{ tab: "clientes", filter: "name", value: "Delta" }, "value"],
    [{ tab: "clientes", filter: "name", value: SENTINEL }, "value"],
    [{ tab: "propuestas", filter: "priority", value: "newest" }, "value"],
    [{ tab: "propuestas", filter: "sort", value: "high" }, "value"],
    [{ tab: "resumen", filter: "name", value: "text" }, "tab"],
    [{ tab: "clientes", filter: SENTINEL, value: "text" }, "filter"],
    [{ tab: "clientes", filter: "name" }, "value"],
    [{ tab: "clientes", value: "text" }, "filter"],
    [{ tab: "clientes", filter: "name", value: "text", text: SENTINEL }, undefined],
  ];
  for (const [fields, field] of invalid) {
    const { handler, store } = makeLambda();
    const r = await call(handler, "POST", path, { ...common, ...fields });
    assert.equal(r.status, 400, JSON.stringify(fields));
    assert.equal(r.json.success, false);
    assert.ok(!r.raw.includes(SENTINEL), "la respuesta repite el valor recibido");
    if (field) assert.ok(r.json.message.includes(`«${field}»`), r.json.message);
    assert.equal((await store.listAll()).length, 0);
  }
});

test("TC-F1-179: la exportación CSV escribe la fila event con tab, filter y value en detail", async () => {
  const { handler, store } = makeLambda();
  await call(handler, "POST", path, { ...common, tab: "propuestas", filter: "sort", value: "oldest" });
  const { content } = buildExport(await store.listAll(), "csv", FIXED_NOW);
  const row = content.split("\r\n").find((line) => line.startsWith('"event"'));
  assert.ok(row, "falta la fila event");
  assert.ok(row.includes('"filter_changed"'));
  // El detalle es la sexta celda: JSON dentro de comillas CSV con las comillas duplicadas.
  const match = /,"(\{""visitId"".*\})",/.exec(row);
  assert.ok(match, "falta el detalle");
  const detail = JSON.parse(match[1].replaceAll('""', '"'));
  assert.deepEqual(detail, { visitId: VISIT_ID, tab: "propuestas", filter: "sort", value: "oldest" });
});
