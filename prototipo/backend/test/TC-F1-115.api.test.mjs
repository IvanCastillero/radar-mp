// TC-F1-115 (CA-V12): el motivo se recorta o se descarta igual que en el portal.
import assert from "node:assert/strict";
import test from "node:test";
import { call, makeLambda } from "./helpers.mjs";

test("TC-F1-115: incorrect con espacios alrededor se guarda recortado", async () => {
  const { handler } = makeLambda();
  const r = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "incorrect", reason: "   no aplica   " });
  assert.deepEqual(r.json.data, { classification: "incorrect", reason: "no aplica" });
  const read = await call(handler, "GET", "/sdl/T4K2Q8M1ZP/answers");
  assert.equal(read.json.data.classifications["rec-01"].reason, "no aplica");
});

test("TC-F1-115: el rango se mide sobre el texto recortado", async () => {
  const { handler } = makeLambda();
  const r = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "noValue", reason: "  abcd  " });
  assert.equal(r.status, 400);
});

test("TC-F1-115: toClient descarta el motivo", async () => {
  const { handler } = makeLambda();
  const r = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "toClient", reason: "texto que no se guarda" });
  assert.deepEqual(r.json.data, { classification: "toClient", reason: null });
});

test("TC-F1-115: credibleWouldUse descarta el motivo y credibleWouldNotUse lo recorta", async () => {
  const { handler } = makeLambda();
  const a = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/cost-ratings/rec-01", { rating: "credibleWouldUse", reason: "texto que no se guarda" });
  assert.deepEqual(a.json.data, { rating: "credibleWouldUse", reason: null });
  const b = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/cost-ratings/rec-02", { rating: "credibleWouldNotUse", reason: "  no lo usaría hoy  " });
  assert.deepEqual(b.json.data, { rating: "credibleWouldNotUse", reason: "no lo usaría hoy" });
});
