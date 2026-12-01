// TC-F1-125 (CA-V12, CA-V21): lista blanca de ids por código (D-V14).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createHandler, loadAllowedIds } from "../src/index.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";
import { call, CODE_A, makeLambda } from "./helpers.mjs";

test("TC-F1-125: un recId de otro código o inventado da 404 y no escribe", async () => {
  const { handler, store } = makeLambda();
  for (const recId of ["rec-t9q7", "r99"]) {
    const r = await call(handler, "PUT", `/sdl/${CODE_A}/classifications/${recId}`, { classification: "toClient" });
    assert.equal(r.status, 404, recId);
    assert.equal(r.json.message, "El recurso no existe.");
  }
  const cost = await call(handler, "PUT", `/sdl/${CODE_A}/cost-ratings/r99`, { rating: "credibleWouldUse" });
  assert.equal(cost.status, 404);
  const adjustment = await call(handler, "PUT", `/sdl/${CODE_A}/cost-adjustments/r99`, { assumptions: { probability: [1, 2] } });
  assert.equal(adjustment.status, 404);
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-125: un clientId inventado o de otro código da 404 y no escribe", async () => {
  const { handler, store } = makeLambda();
  for (const clientId of ["cli-t9q7", "c99"]) {
    const r = await call(handler, "PUT", `/sdl/${CODE_A}/searches/${clientId}`, {});
    assert.equal(r.status, 404, clientId);
    assert.equal(r.json.message, "El recurso no existe.");
  }
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-125: con ids del código, 200", async () => {
  const { handler } = makeLambda();
  assert.equal((await call(handler, "PUT", `/sdl/${CODE_A}/classifications/rec-t4k2`, { classification: "toClient" })).status, 200);
  assert.equal((await call(handler, "PUT", `/sdl/${CODE_A}/searches/cli-02`, {})).status, 200);
});

test("TC-F1-125: sin el archivo o con el archivo vacío, la Lambda no arranca", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-allowed-"));
  try {
    assert.throws(() => loadAllowedIds(path.join(dir, "no-existe.json")), /allowed-ids/);
    const empty = path.join(dir, "vacio.json");
    fs.writeFileSync(empty, "{}");
    assert.throws(() => createHandler({ store: createMemoryStore(), allowedIds: loadAllowedIds(empty) }));
    const broken = path.join(dir, "roto.json");
    fs.writeFileSync(broken, "{no es json");
    assert.throws(() => loadAllowedIds(broken), /allowed-ids/);
    const good = path.join(dir, "bien.json");
    fs.writeFileSync(good, JSON.stringify({ [CODE_A]: { recommendations: ["r1"], clients: ["c1"] } }));
    assert.doesNotThrow(() => createHandler({ store: createMemoryStore(), allowedIds: loadAllowedIds(good) }));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
