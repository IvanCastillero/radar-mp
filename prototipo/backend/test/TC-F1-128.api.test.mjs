// TC-F1-128 (CA-V12): content-type JSON obligatorio, tope del cuerpo en base64 y números acotados (D-V23).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda, VISIT_ID } from "./helpers.mjs";

const event = { type: "site_opened", visitId: VISIT_ID, occurredAt: "2026-11-27T15:00:00.000Z" };
const classificationPath = `/sdl/${CODE_A}/classifications/rec-01`;

test("TC-F1-128: sin content-type o con text/plain, PUT y POST dan 400", async () => {
  const { handler, store } = makeLambda();
  const cases = [
    ["PUT", classificationPath, { classification: "toClient" }],
    ["POST", `/sdl/${CODE_A}/events`, event],
  ];
  for (const [method, path, body] of cases) {
    const none = await call(handler, method, path, body, { noContentType: true });
    assert.equal(none.status, 400, `${method} sin content-type`);
    assert.equal(none.json.message, "La solicitud no es válida.");
    const plain = await call(handler, method, path, body, { headers: { "content-type": "text/plain" } });
    assert.equal(plain.status, 400, `${method} text/plain`);
    const form = await call(handler, method, path, body, { headers: { "content-type": "application/x-www-form-urlencoded" } });
    assert.equal(form.status, 400, `${method} form`);
  }
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-128: con application/json; charset=utf-8 se acepta", async () => {
  const { handler } = makeLambda();
  const put = await call(handler, "PUT", classificationPath, { classification: "toClient" }, { headers: { "content-type": "application/json; charset=utf-8" } });
  assert.equal(put.status, 200);
  const post = await call(handler, "POST", `/sdl/${CODE_A}/events`, event, { headers: { "content-type": "Application/JSON" } });
  assert.equal(post.status, 200);
});

test("TC-F1-128: GET no exige content-type", async () => {
  const { handler } = makeLambda();
  assert.equal((await call(handler, "GET", `/sdl/${CODE_A}/answers`, undefined, { noContentType: true })).status, 200);
});

test("TC-F1-128: base64 de 5464 caracteres se acepta; de 5465, 400", async () => {
  const { handler } = makeLambda();
  const make = (bytes) => {
    const overhead = Buffer.byteLength(JSON.stringify({ classification: "toClient", pad: "" }));
    return JSON.stringify({ classification: "toClient", pad: "a".repeat(bytes - overhead) });
  };
  const send = (text) => handler({
    requestContext: { requestId: "r", http: { method: "PUT" } },
    rawPath: classificationPath,
    headers: { "content-type": "application/json" },
    body: Buffer.from(text).toString("base64"),
    isBase64Encoded: true,
  }, {});
  const at = make(4096);
  assert.equal(Buffer.from(at).toString("base64").length, 5464);
  assert.equal((await send(at)).statusCode, 200);
  const over = make(4099);
  assert.equal(Buffer.from(over).toString("base64").length, 5468);
  assert.equal((await send(over)).statusCode, 400);
});

test("TC-F1-128: un ajuste con 1000000001 da 400; con 1000000000, se acepta", async () => {
  const { handler } = makeLambda();
  const path = `/sdl/${CODE_A}/cost-adjustments/rec-01`;
  const bad = await call(handler, "PUT", path, { assumptions: { equipmentCost: [0, 1000000001] } });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.message.includes("assumptions.equipmentCost"));
  assert.equal((await call(handler, "PUT", path, { assumptions: { equipmentCost: [0, 1e9] } })).status, 200);
  assert.equal((await call(handler, "PUT", path, { assumptions: { equipmentCost: [1000000001, 1000000001] } })).status, 400);
});
