// TC-F1-138 (CA-V15, revisión 5.2): level "warn" en 4xx y 429, "info" en 2xx, "error" en 5xx (D-V28).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda, VISIT_ID } from "./helpers.mjs";

const lastLine = (logs) => JSON.parse(logs.at(-1));
const event = { type: "site_opened", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };

test("TC-F1-138: 404 y 400 llevan warn; 200 lleva info", async () => {
  const { handler, logs } = makeLambda();
  await call(handler, "GET", `/sdl/${CODE_A}/answers`);
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [200, "info"]);
  await call(handler, "GET", "/sdl/ZZZZZZZZZ9/answers");
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [404, "warn"]);
  await call(handler, "PUT", `/sdl/${CODE_A}/classifications/rec-01`, { classification: "urgent" });
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [400, "warn"]);
});

test("TC-F1-138: el 429 del tope de eventos lleva warn", async () => {
  const { handler, store, logs } = makeLambda();
  store.reserveEvent = async () => false;
  await call(handler, "POST", `/sdl/${CODE_A}/events`, event);
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [429, "warn"]);
});

test("TC-F1-138: 500 lleva error", async () => {
  const { handler, store, logs } = makeLambda();
  store.putItem = async () => { throw new Error("falla"); };
  await call(handler, "PUT", `/sdl/${CODE_A}/classifications/rec-01`, { classification: "toClient" });
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [500, "error"]);
});

test("TC-F1-138: una invocación que no es HTTP (400) lleva warn", async () => {
  const { handler, logs } = makeLambda();
  await handler({ action: "export" }, {});
  assert.deepEqual([lastLine(logs).status, lastLine(logs).level], [400, "warn"]);
});
