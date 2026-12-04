// TC-F1-113 (CA-V12): guardar y leer por código; reemplazo; borrado con pending o ajustes vacíos; aislamiento.
import assert from "node:assert/strict";
import test from "node:test";
import { call, makeLambda, FIXED_NOW } from "./helpers.mjs";

const base = "/sdl/T4K2Q8M1ZP";

test("TC-F1-113: guarda las cuatro respuestas y las devuelve con la forma de V3.4", async () => {
  const { handler } = makeLambda();
  const adjustment = { probability: [10, 40], hourlyCost: null };

  const r1 = await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "incorrect", reason: "No aplica a este cliente" });
  const r2 = await call(handler, "PUT", `${base}/cost-ratings/rec-01`, { rating: "notCredible", reason: "El rango es muy alto" });
  const r3 = await call(handler, "PUT", `${base}/cost-adjustments/rec-01`, { assumptions: adjustment });
  const r4 = await call(handler, "PUT", `${base}/searches/cli-01`, {});
  for (const r of [r1, r2, r3, r4]) {
    assert.equal(r.status, 200);
    assert.equal(r.json.success, true);
    assert.equal(typeof r.json.message, "string");
  }
  assert.deepEqual(r1.json.data, { classification: "incorrect", reason: "No aplica a este cliente" });
  assert.deepEqual(r3.json.data, { assumptions: adjustment });

  const read = await call(handler, "GET", `${base}/answers`);
  assert.equal(read.status, 200);
  assert.deepEqual(read.json.data, {
    classifications: { "rec-01": { classification: "incorrect", reason: "No aplica a este cliente" } },
    costRatings: { "rec-01": { rating: "notCredible", reason: "El rango es muy alto" } },
    costAdjustments: { "rec-01": adjustment },
    searches: { "cli-01": FIXED_NOW.toISOString() },
  });
});

test("TC-F1-113: un segundo PUT reemplaza y no acumula", async () => {
  const { handler } = makeLambda();
  await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "toClient" });
  await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "toSales" });
  const { json } = await call(handler, "GET", `${base}/answers`);
  assert.deepEqual(json.data.classifications, { "rec-01": { classification: "toSales", reason: null } });
});

test("TC-F1-113: pending y ajustes vacíos borran el elemento", async () => {
  const { handler, store } = makeLambda();
  await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "toClient" });
  await call(handler, "PUT", `${base}/cost-ratings/rec-01`, { rating: "credibleWouldUse" });
  await call(handler, "PUT", `${base}/cost-adjustments/rec-01`, { assumptions: { probability: [1, 2] } });
  assert.equal((await store.listAnswers("SDL#T4K2Q8M1ZP")).length, 3);

  const a = await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "pending" });
  const b = await call(handler, "PUT", `${base}/cost-ratings/rec-01`, { rating: "pending" });
  const c = await call(handler, "PUT", `${base}/cost-adjustments/rec-01`, { assumptions: {} });
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(c.status, 200);
  assert.equal((await store.listAnswers("SDL#T4K2Q8M1ZP")).length, 0);
  const { json } = await call(handler, "GET", `${base}/answers`);
  assert.deepEqual(json.data, { classifications: {}, costRatings: {}, costAdjustments: {}, searches: {} });
});

test("TC-F1-113: los datos de un código no aparecen al leer otro", async () => {
  const { handler } = makeLambda();
  await call(handler, "PUT", `${base}/classifications/rec-01`, { classification: "toClient" });
  await call(handler, "PUT", "/sdl/T9Q7W3R5XN/classifications/rec-01", { classification: "toSales" });
  const other = await call(handler, "GET", "/sdl/T9Q7W3R5XN/answers");
  assert.deepEqual(other.json.data.classifications, { "rec-01": { classification: "toSales", reason: null } });
  const first = await call(handler, "GET", `${base}/answers`);
  assert.deepEqual(first.json.data.classifications, { "rec-01": { classification: "toClient", reason: null } });
});

test("TC-F1-113: los elementos llevan expiresAt a 120 días y updatedAt", async () => {
  const { handler, store } = makeLambda();
  await call(handler, "PUT", `${base}/searches/cli-01`, {});
  const [item] = await store.listAnswers("SDL#T4K2Q8M1ZP");
  assert.equal(item.sk, "ANSWER#search#cli-01");
  assert.equal(item.expiresAt, Math.floor(FIXED_NOW.getTime() / 1000) + 120 * 24 * 3600);
  assert.equal(item.updatedAt, FIXED_NOW.toISOString());
});

test("TC-F1-113: el evento se guarda bajo EVENT# y responde received", async () => {
  const { handler, store } = makeLambda();
  const event = { type: "tab_changed", visitId: "123e4567-e89b-42d3-a456-426614174000", occurredAt: "2026-11-27T15:00:00.000Z", tab: "resumen" };
  const r = await call(handler, "POST", `${base}/events`, event);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.data, { received: true });
  const all = (await store.listAll()).filter((item) => item.sk.startsWith("EVENT#"));
  assert.equal(all.length, 1);
  // El contador del código cuenta el evento y vence con el resto (D-V15).
  const counter = (await store.listAll()).find((item) => item.sk === "COUNTER#events");
  assert.equal(counter.count, 1);
  assert.equal(typeof counter.expiresAt, "number");
  assert.match(all[0].sk, /^EVENT#2026-11-27T15:00:00\.000Z#[0-9a-f-]{36}$/);
  assert.equal(all[0].tab, "resumen");
  assert.equal(all[0].receivedAt, FIXED_NOW.toISOString());
});
