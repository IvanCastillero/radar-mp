// TC-F1-114 (CA-V12): rechazos 400 con el campo y sin el valor; 404 para códigos fuera de allowed-ids.json.
import assert from "node:assert/strict";
import test from "node:test";
import { call, makeLambda, VISIT_ID } from "./helpers.mjs";

const base = "/sdl/T4K2Q8M1ZP";
const SENTINEL = "valor-centinela-xyz";

async function expect400(handler, method, path, body, field) {
  const r = await call(handler, method, path, body);
  assert.equal(r.status, 400, `se esperaba 400 en ${path}`);
  assert.equal(r.json.success, false);
  assert.equal(r.json.data, null);
  assert.ok(r.json.message.length > 0);
  assert.ok(!r.raw.includes(SENTINEL), "la respuesta repite el valor recibido");
  if (field) {
    assert.ok(r.json.message.includes(field), `el mensaje debe nombrar «${field}»: ${r.json.message}`);
  }
  return r;
}

test("TC-F1-114: cuerpo de 4097 bytes, JSON inválido y cuerpo que no es objeto", async () => {
  const { handler } = makeLambda();
  const overhead = Buffer.byteLength(JSON.stringify({ classification: "incorrect", reason: "" }));
  const big = JSON.stringify({ classification: "incorrect", reason: "a".repeat(4097 - overhead) });
  assert.equal(Buffer.byteLength(big), 4097);
  const r = await expect400(handler, "PUT", `${base}/classifications/rec-01`, big);
  assert.equal(r.json.message, "La solicitud no es válida.");
  await expect400(handler, "PUT", `${base}/classifications/rec-01`, "{no es json");
  await expect400(handler, "PUT", `${base}/classifications/rec-01`, "[1,2]");
  await expect400(handler, "PUT", `${base}/classifications/rec-01`, "null");
});

test("TC-F1-114: un cuerpo de exactamente 4096 bytes no se rechaza por tamaño", async () => {
  const { handler } = makeLambda();
  const overhead = Buffer.byteLength(JSON.stringify({ classification: "toClient", pad: "" }));
  const text = JSON.stringify({ classification: "toClient", pad: "a".repeat(4096 - overhead) });
  assert.equal(Buffer.byteLength(text), 4096);
  const r = await call(handler, "PUT", `${base}/classifications/rec-01`, text);
  assert.equal(r.status, 200);
});

test("TC-F1-114: ids con formato inválido", async () => {
  const { handler } = makeLambda();
  await expect400(handler, "PUT", `${base}/classifications/r01;drop`, { classification: "toClient" }, "recId");
  await expect400(handler, "PUT", `${base}/classifications/${"a".repeat(41)}`, { classification: "toClient" }, "recId");
  await expect400(handler, "PUT", `${base}/searches/cli%3Bdrop`, { searchedAt: "2026-11-27T15:00:00Z" }, "clientId");
  const ok = await call(handler, "PUT", `${base}/classifications/${"a".repeat(40)}`, { classification: "toClient" });
  assert.equal(ok.status, 200);
});

test("TC-F1-114: valores fuera de lista y motivos fuera de rango", async () => {
  const { handler } = makeLambda();
  const p = `${base}/classifications/rec-01`;
  await expect400(handler, "PUT", p, { classification: "urgent" }, "classification");
  await expect400(handler, "PUT", p, { classification: "incorrect", reason: "abcd" }, "reason");
  await expect400(handler, "PUT", p, { classification: "incorrect", reason: "a".repeat(301) }, "reason");
  await expect400(handler, "PUT", p, { classification: "incorrect" }, "reason");
  await expect400(handler, "PUT", p, { classification: "noValue", reason: 12345 }, "reason");
  assert.equal((await call(handler, "PUT", p, { classification: "incorrect", reason: "abcde" })).status, 200);
  assert.equal((await call(handler, "PUT", p, { classification: "incorrect", reason: "a".repeat(300) })).status, 200);
  const q = `${base}/cost-ratings/rec-01`;
  await expect400(handler, "PUT", q, { rating: "great" }, "rating");
  await expect400(handler, "PUT", q, { rating: "notCredible", reason: "a".repeat(9) }, "reason");
  await expect400(handler, "PUT", q, { rating: "credibleWouldNotUse", reason: "a".repeat(301) }, "reason");
  assert.equal((await call(handler, "PUT", q, { rating: "notCredible", reason: "a".repeat(10) })).status, 200);
});

test("TC-F1-114: ajustes inválidos y válidos", async () => {
  const { handler } = makeLambda();
  const p = `${base}/cost-adjustments/rec-01`;
  await expect400(handler, "PUT", p, { assumptions: { probability: [50, 10] } }, "assumptions.probability");
  await expect400(handler, "PUT", p, { assumptions: { downtimeHours: [-1, 3] } }, "assumptions.downtimeHours");
  await expect400(handler, "PUT", p, { assumptions: { probability: [10, 101] } }, "assumptions.probability");
  await expect400(handler, "PUT", p, { assumptions: { [SENTINEL]: [1, 2] } }, "assumptions");
  await expect400(handler, "PUT", p, { assumptions: { downtimeHours: null } }, "assumptions.downtimeHours");
  await expect400(handler, "PUT", p, { assumptions: { otherCosts: [1, "2"] } }, "assumptions.otherCosts");
  await expect400(handler, "PUT", p, { assumptions: { otherCosts: [1, 2, 3] } }, "assumptions.otherCosts");
  await expect400(handler, "PUT", p, { assumptions: [] }, "assumptions");
  await expect400(handler, "PUT", p, {}, "assumptions");
  const ok = await call(handler, "PUT", p, { assumptions: { hourlyCost: null, probability: [0, 100] } });
  assert.equal(ok.status, 200);
});

test("TC-F1-114: fecha no ISO en occurredAt; la búsqueda ignora searchedAt (D-V36)", async () => {
  const { handler } = makeLambda();
  const event = { type: "site_opened", visitId: "123e4567-e89b-42d3-a456-426614174000" };
  await expect400(handler, "POST", `${base}/events`, { ...event, occurredAt: "27/11/2026" }, "occurredAt");
  await expect400(handler, "POST", `${base}/events`, { ...event, occurredAt: "2026-02-30T10:00:00Z" }, "occurredAt");
  // Cualquier searchedAt del cliente se ignora; el cuerpo debe seguir siendo un objeto JSON.
  assert.equal((await call(handler, "PUT", `${base}/searches/cli-01`, { searchedAt: "27/11/2026" })).status, 200);
  assert.equal((await call(handler, "PUT", `${base}/searches/cli-01`, [])).status, 400);
});

test("TC-F1-114: eventos con type desconocido, campo de más, campos faltantes y visitId inválido", async () => {
  const { handler } = makeLambda();
  const p = `${base}/events`;
  const common = { visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };
  await expect400(handler, "POST", p, { ...common, type: "hacked" }, "type");
  await expect400(handler, "POST", p, { ...common, type: "site_opened", [SENTINEL]: "x" });
  await expect400(handler, "POST", p, { ...common, type: "site_opened", note: SENTINEL });
  await expect400(handler, "POST", p, { ...common, type: "tab_changed", tab: "otra" }, "tab");
  await expect400(handler, "POST", p, { ...common, type: "tab_changed" }, "tab");
  await expect400(handler, "POST", p, { ...common, type: "client_opened", clientId: "a;b" }, "clientId");
  await expect400(handler, "POST", p, { ...common, type: "classification_saved", recommendationId: "r1", value: "urgent" }, "value");
  await expect400(handler, "POST", p, { ...common, type: "assumptions_adjusted", recommendationId: "r1", fields: ["foo"] }, "fields");
  await expect400(handler, "POST", p, { type: "site_opened", visitId: "no-uuid", occurredAt: common.occurredAt }, "visitId");
  await expect400(handler, "POST", p, { type: "site_opened", visitId: VISIT_ID, occurredAt: "ayer" }, "occurredAt");
  for (const ev of [
    { type: "site_opened" },
    { type: "tab_changed", tab: "clientes" },
    { type: "client_opened", clientId: "cli-01" },
    { type: "classification_saved", recommendationId: "rec-01", value: "toClient" },
    { type: "cost_rated", recommendationId: "rec-01", value: "notCredible" },
    { type: "assumptions_adjusted", recommendationId: "rec-01", fields: ["probability", "hourlyCost"] },
    { type: "search_clicked", clientId: "cli-01" },
  ]) {
    const r = await call(handler, "POST", p, { ...common, ...ev });
    assert.equal(r.status, 200, ev.type);
  }
});

test("TC-F1-114: códigos fuera de allowed-ids.json o con mal formato dan 404 y no escriben", async () => {
  // El mismo almacén que usa la Lambda que recibe las solicitudes: si escribiera, se vería aquí.
  const { handler, store } = makeLambda();
  for (const code of ["ZZZZZZZZZ9", "abc", "T4K2Q8M1ZPXYZ", "t4k2q8m1zp", "TST4K2"]) {
    const get = await call(handler, "GET", `/sdl/${code}/answers`);
    assert.equal(get.status, 404, code);
    assert.equal(get.json.message, "El enlace no es válido.");
    const put = await call(handler, "PUT", `/sdl/${code}/classifications/rec-01`, { classification: "toClient" });
    assert.equal(put.status, 404, code);
    const post = await call(handler, "POST", `/sdl/${code}/events`, { type: "site_opened", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" });
    assert.equal(post.status, 404, code);
  }
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-114: el orden es cuerpo, luego código, luego ids", async () => {
  const { handler } = makeLambda();
  const a = await call(handler, "PUT", "/sdl/ZZZZZZZZZ9/classifications/rec-01", "{roto");
  assert.equal(a.status, 400);
  const b = await call(handler, "PUT", "/sdl/ZZZZZZZZZ9/classifications/r;1", { classification: "toClient" });
  assert.equal(b.status, 404);
});

function base64Event(text, recId = "rec-01") {
  return {
    requestContext: { requestId: "r", http: { method: "PUT" } },
    rawPath: `${base}/classifications/${recId}`,
    headers: { "content-type": "application/json" },
    body: Buffer.from(text).toString("base64"),
    isBase64Encoded: true,
  };
}

test("TC-F1-114: un cuerpo base64 se decodifica y se mide; uno grande se rechaza sin decodificar", async () => {
  const { handler } = makeLambda();
  const small = await handler(base64Event(JSON.stringify({ classification: "toClient" })), {});
  assert.equal(small.statusCode, 200);

  // 5000 bytes de JSON válido: en base64 son 6668 caracteres, más que el tope de 5464.
  const overhead = Buffer.byteLength(JSON.stringify({ classification: "toClient", pad: "" }));
  const big = JSON.stringify({ classification: "toClient", pad: "a".repeat(5000 - overhead) });
  const encoded = Buffer.from(big).toString("base64");
  assert.ok(encoded.length > 5464);
  const spy = test.mock.method(Buffer, "from");
  try {
    const r = await handler(base64Event(big), {});
    assert.equal(r.statusCode, 400);
    assert.equal(JSON.parse(r.body).message, "La solicitud no es válida.");
    const decoded = spy.mock.calls.some((c) => c.arguments[1] === "base64" && c.arguments[0] === encoded);
    assert.equal(decoded, false, "no debe decodificar un cuerpo base64 sobre el tope");
  } finally {
    spy.mock.restore();
  }
});

test("TC-F1-114: ids que no son del código dan 404 con «El recurso no existe.»", async () => {
  const { handler, store } = makeLambda();
  const r = await call(handler, "PUT", `${base}/classifications/rec-t9q7`, { classification: "toClient" });
  assert.equal(r.status, 404);
  assert.equal(r.json.message, "El recurso no existe.");
  assert.equal((await store.listAll()).length, 0);
});
