// TC-F1-129 (CA-V12): el motivo se valida como UTF-8 bien formado, se normaliza y se limpia antes de medirlo (D-V23).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda } from "./helpers.mjs";

const path = `/sdl/${CODE_A}/classifications/rec-01`;
const put = (handler, reason) => call(handler, "PUT", path, { classification: "incorrect", reason });

test("TC-F1-129: un sustituto suelto da 400 sin repetir el valor", async () => {
  const { handler, store } = makeLambda();
  // JSON.stringify escapa el sustituto suelto como \ud800 y el servidor lo recupera al interpretar el JSON.
  const r = await put(handler, "motivo \ud800 roto");
  assert.equal(r.status, 400);
  assert.ok(r.json.message.includes("reason"));
  assert.equal((await store.listAll()).length, 0);
});

test("TC-F1-129: U+202E y los caracteres de control se quitan; el salto de línea se conserva", async () => {
  const { handler } = makeLambda();
  const r = await put(handler, "texto‮ con\u0000 con\u0007trol\u007F y⁦ dir⁩\nsegunda línea");
  assert.equal(r.status, 200);
  assert.equal(r.json.data.reason, "texto con control y dir\nsegunda línea");
  const read = await call(handler, "GET", `/sdl/${CODE_A}/answers`);
  assert.equal(read.json.data.classifications["rec-01"].reason, "texto con control y dir\nsegunda línea");
});

test("TC-F1-129: se normaliza a NFC", async () => {
  const { handler } = makeLambda();
  const r = await put(handler, "canción incorrecta"); // «o» + acento combinante
  assert.equal(r.status, 200);
  assert.equal(r.json.data.reason, "canción incorrecta");
  assert.equal(r.json.data.reason.normalize("NFC"), r.json.data.reason);
});

test("TC-F1-129: el largo se mide después de limpiar; si queda bajo el mínimo, 400", async () => {
  const { handler } = makeLambda();
  // Seis caracteres, pero dos son de control: quedan 4 y el mínimo es 5.
  assert.equal((await put(handler, "ab\u0000cd‮")).status, 400);
  assert.equal((await put(handler, "ab\u0000cde")).status, 200);
  // 301 caracteres con 2 de dirección: quedan 299 y se acepta.
  assert.equal((await put(handler, `${"a".repeat(299)}‮‭`)).status, 200);
  assert.equal((await put(handler, "a".repeat(301))).status, 400);
});

test("TC-F1-129: la calificación aplica la misma limpieza", async () => {
  const { handler } = makeLambda();
  const r = await call(handler, "PUT", `/sdl/${CODE_A}/cost-ratings/rec-01`, { rating: "notCredible", reason: "no‮ es creíble\u0000 nunca" });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.reason, "no es creíble nunca");
});
