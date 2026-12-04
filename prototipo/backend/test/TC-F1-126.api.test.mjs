// TC-F1-126 (CA-V20): tope de 5000 eventos por código con un contador condicional (D-V15).
import assert from "node:assert/strict";
import test from "node:test";
import { createDynamoStore } from "../src/radar-mp.db.mjs";
import { call, CODE_A, CODE_B, makeLambda, VISIT_ID } from "./helpers.mjs";

const event = { type: "site_opened", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };

test("TC-F1-126: con 5000 eventos el siguiente da 429 y no se guarda; otro código sigue", async () => {
  const { handler, store } = makeLambda();
  for (let i = 0; i < 5000; i += 1) {
    const r = await call(handler, "POST", `/sdl/${CODE_A}/events`, event);
    assert.equal(r.status, 200);
  }
  const blocked = await call(handler, "POST", `/sdl/${CODE_A}/events`, event);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.success, false);
  assert.equal(blocked.json.message, "Se alcanzó el límite de eventos.");
  const events = (await store.listAll()).filter((item) => item.sk.startsWith("EVENT#"));
  assert.equal(events.length, 5000);

  const other = await call(handler, "POST", `/sdl/${CODE_B}/events`, event);
  assert.equal(other.status, 200);
});

test("TC-F1-126: un evento inválido no consume el contador", async () => {
  const { handler, store } = makeLambda();
  await call(handler, "POST", `/sdl/${CODE_A}/events`, { ...event, type: "hacked" });
  assert.equal((await store.listAll()).length, 0);
});

// Cliente de DynamoDB falso: registra los comandos y responde lo que se le indique.
function fakeSdk(behavior) {
  const sent = [];
  class Command { constructor(input) { this.input = input; } }
  const sdk = { UpdateItemCommand: class UpdateItemCommand extends Command {}, PutItemCommand: class PutItemCommand extends Command {} };
  const client = { send: async (command) => { sent.push(command); return behavior(command); } };
  return { sdk, client, sent };
}

test("TC-F1-126: el adaptador de DynamoDB incrementa con UpdateItem y ConditionExpression, en un solo paso", async () => {
  const { sdk, client, sent } = fakeSdk(() => ({}));
  const store = createDynamoStore({ tableName: "tabla", client, sdk });
  const allowed = await store.reserveEvent(`SDL#${CODE_A}`, { limit: 5000, expiresAt: 1790000000 });
  assert.equal(allowed, true);
  assert.equal(sent.length, 1, "una sola llamada: no lee y luego escribe");
  const { input } = sent[0];
  assert.equal(sent[0].constructor.name, "UpdateItemCommand");
  assert.deepEqual(input.Key, { pk: { S: `SDL#${CODE_A}` }, sk: { S: "COUNTER#events" } });
  assert.match(input.ConditionExpression, /attribute_not_exists/);
  assert.match(input.ConditionExpression, /</);
  assert.match(input.UpdateExpression, /ADD/);
  assert.deepEqual(input.ExpressionAttributeValues[":limit"], { N: "5000" });
});

test("TC-F1-126: si la condición falla, el adaptador responde false; otros errores se propagan", async () => {
  const failed = fakeSdk(() => { const e = new Error("x"); e.name = "ConditionalCheckFailedException"; throw e; });
  const store = createDynamoStore({ tableName: "tabla", client: failed.client, sdk: failed.sdk });
  assert.equal(await store.reserveEvent("SDL#X", { limit: 5000, expiresAt: 1 }), false);

  const broken = fakeSdk(() => { throw new Error("falla de red"); });
  const store2 = createDynamoStore({ tableName: "tabla", client: broken.client, sdk: broken.sdk });
  await assert.rejects(() => store2.reserveEvent("SDL#X", { limit: 5000, expiresAt: 1 }), /falla de red/);
});
