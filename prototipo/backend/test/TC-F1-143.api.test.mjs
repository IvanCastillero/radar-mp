// TC-F1-143 (CA-V28): los ids de un evento deben pertenecer al código; si no, 404 sin guardar ni contar (D-V34).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda, VISIT_ID } from "./helpers.mjs";

const base = { visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };
const path = `/sdl/${CODE_A}/events`;

test("TC-F1-143: un recommendationId de otro código o un clientId inventado dan 404 sin guardar ni contar", async () => {
  const { handler, store } = makeLambda();
  const reserved = [];
  const original = store.reserveEvent;
  store.reserveEvent = async (...args) => { reserved.push(args); return original(...args); };
  const attempts = [
    { ...base, type: "classification_saved", recommendationId: "rec-t9q7", value: "toClient" },
    { ...base, type: "cost_rated", recommendationId: "r99", value: "notCredible" },
    { ...base, type: "assumptions_adjusted", recommendationId: "r99", fields: ["probability"] },
    { ...base, type: "client_opened", clientId: "c99" },
    { ...base, type: "search_clicked", clientId: "cli-t9q7" },
  ];
  for (const body of attempts) {
    const r = await call(handler, "POST", path, body);
    assert.equal(r.status, 404, body.type);
    assert.equal(r.json.message, "El recurso no existe.");
  }
  assert.deepEqual(reserved, [], "no incrementa el contador");
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-143: con ids del código se guarda y cuenta", async () => {
  const { handler, store } = makeLambda();
  assert.equal((await call(handler, "POST", path, { ...base, type: "classification_saved", recommendationId: "rec-t4k2", value: "toClient" })).status, 200);
  assert.equal((await call(handler, "POST", path, { ...base, type: "client_opened", clientId: "cli-02" })).status, 200);
  assert.equal((await store.listAll()).filter((item) => item.sk.startsWith("EVENT#")).length, 2);
  assert.ok((await store.listAll()).some((item) => item.sk === "COUNTER#events"));
});

test("TC-F1-143: los eventos sin ids (site_opened, tab_changed) no cambian", async () => {
  const { handler } = makeLambda();
  assert.equal((await call(handler, "POST", path, { ...base, type: "site_opened" })).status, 200);
  assert.equal((await call(handler, "POST", path, { ...base, type: "tab_changed", tab: "resumen" })).status, 200);
});
