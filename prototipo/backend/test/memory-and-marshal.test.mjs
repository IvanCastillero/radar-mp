// Comprobaciones auxiliares sin caso propio en la matriz: conversión de atributos de DynamoDB y códigos de SDL.
import assert from "node:assert/strict";
import test from "node:test";
import { fromAttributes, toAttributes } from "../src/radar-mp.db.mjs";
import { createHandler } from "../src/index.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";

test("la conversión de atributos de DynamoDB es reversible", () => {
  const item = { pk: "SDL#T4K2Q8M1ZP", expiresAt: 1790000000, reason: null, ok: true, assumptions: { probability: [1, 2.5], hourlyCost: null }, fields: ["a"] };
  const attributes = toAttributes(item);
  assert.deepEqual(attributes.expiresAt, { N: "1790000000" });
  assert.deepEqual(attributes.reason, { NULL: true });
  assert.deepEqual(fromAttributes(attributes), item);
});

test("sin allowed-ids, vacío o con un código inválido no se puede armar la Lambda", () => {
  const store = createMemoryStore();
  const valid = { recommendations: ["r1"], clients: ["c1"] };
  assert.throws(() => createHandler({ store }));
  assert.throws(() => createHandler({ store, allowedIds: {} }));
  assert.throws(() => createHandler({ store, allowedIds: { abc: valid } }));
  assert.throws(() => createHandler({ store, allowedIds: { T4K2Q8M1ZP: { recommendations: ["r;1"], clients: [] } } }));
  assert.throws(() => createHandler({ store, allowedIds: { T4K2Q8M1ZP: { clients: [] } } }));
  assert.doesNotThrow(() => createHandler({ store, allowedIds: { T4K2Q8M1ZP: valid } }));
});
