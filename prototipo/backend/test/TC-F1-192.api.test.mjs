// TC-F1-192 (CA-V44, CA-V46): filtro por producto y evento services_opened (versión 6, D-V49 y D-V53).
import assert from "node:assert/strict";
import test from "node:test";
import { call, makeLambda, VISIT_ID } from "./helpers.mjs";

const path = "/sdl/T4K2Q8M1ZP/events";
const common = { visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };

test("TC-F1-192: acepta propuestas/product con selected y all, y services_opened con clientId", async () => {
  const valid = [
    { type: "filter_changed", tab: "propuestas", filter: "product", value: "selected" },
    { type: "filter_changed", tab: "propuestas", filter: "product", value: "all" },
    { type: "services_opened", clientId: "cli-01" },
  ];
  for (const fields of valid) {
    const { handler } = makeLambda();
    const r = await call(handler, "POST", path, { ...common, ...fields });
    assert.equal(r.status, 200, JSON.stringify(fields));
  }
});

test("TC-F1-192: rechaza con 400 el nombre del producto, otra pestaña y los campos de más", async () => {
  const invalid = [
    [{ type: "filter_changed", tab: "propuestas", filter: "product", value: "IBM MQ" }, "value"],
    [{ type: "filter_changed", tab: "clientes", filter: "product", value: "all" }, "filter"],
    [{ type: "services_opened" }, "clientId"],
    [{ type: "services_opened", clientId: "c 1" }, "clientId"],
    [{ type: "services_opened", clientId: "cli-01", product: "IBM MQ" }, undefined],
  ];
  for (const [fields, field] of invalid) {
    const { handler, store } = makeLambda();
    const r = await call(handler, "POST", path, { ...common, ...fields });
    assert.equal(r.status, 400, JSON.stringify(fields));
    assert.equal(r.json.success, false);
    assert.ok(!r.raw.includes("IBM MQ"), "la respuesta repite el valor recibido");
    if (field) assert.ok(r.json.message.includes(`«${field}»`), r.json.message);
    assert.equal((await store.listAll()).length, 0);
  }
});
