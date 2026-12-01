// TC-F1-133 (CA-V12): cada línea de log lleva level (warn en 4xx desde la 5.2, ver TC-F1-138); los 404 no escriben en el almacén (D-V23).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda, VISIT_ID } from "./helpers.mjs";

const levelOf = (logs, index = -1) => JSON.parse(logs.at(index)).level;

test("TC-F1-133: info en 2xx, warn en 4xx; error en 5xx", async () => {
  const { handler, store, logs } = makeLambda();
  await call(handler, "GET", `/sdl/${CODE_A}/answers`);
  assert.equal(levelOf(logs), "info");
  await call(handler, "PUT", `/sdl/${CODE_A}/classifications/rec-01`, { classification: "urgent" });
  assert.equal(JSON.parse(logs.at(-1)).status, 400);
  assert.equal(levelOf(logs), "warn");
  await call(handler, "GET", "/sdl/ZZZZZZZZZ9/answers");
  assert.equal(JSON.parse(logs.at(-1)).status, 404);
  assert.equal(levelOf(logs), "warn");
  await call(handler, "GET", "/no-existe");
  assert.equal(levelOf(logs), "warn");

  store.putItem = async () => { throw new Error("detalle-interno-centinela"); };
  await call(handler, "PUT", `/sdl/${CODE_A}/classifications/rec-01`, { classification: "toClient" });
  assert.equal(JSON.parse(logs.at(-1)).status, 500);
  assert.equal(levelOf(logs), "error");
  assert.ok(logs.every((line) => typeof JSON.parse(line).level === "string"));
});

test("TC-F1-133: los 404 no escriben en el almacén de la Lambda", async () => {
  const { handler, store } = makeLambda();
  const calls = [];
  for (const name of ["putItem", "deleteItem", "reserveEvent"]) {
    const original = store[name];
    store[name] = async (...args) => { calls.push(name); return original(...args); };
  }
  const event = { type: "site_opened", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };
  await call(handler, "PUT", "/sdl/ZZZZZZZZZ9/classifications/rec-01", { classification: "toClient" });
  await call(handler, "POST", "/sdl/ZZZZZZZZZ9/events", event);
  await call(handler, "PUT", `/sdl/${CODE_A}/classifications/r99`, { classification: "toClient" });
  await call(handler, "PUT", `/sdl/${CODE_A}/searches/c99`, {});
  assert.deepEqual(calls, []);
  assert.equal((await store.listAll()).length, 0);
});
