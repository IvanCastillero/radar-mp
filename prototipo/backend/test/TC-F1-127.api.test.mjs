// TC-F1-127 (CA-V12): occurredAt a menos de 24 horas de la hora del servidor (D-V15). Desde la 5.2 searchedAt
// ya no se valida: lo pone el servidor (D-V36, TC-F1-146).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, FIXED_NOW, makeLambda, VISIT_ID } from "./helpers.mjs";

const shifted = (hours) => new Date(FIXED_NOW.getTime() + hours * 3600 * 1000).toISOString();
const eventAt = (occurredAt) => ({ type: "site_opened", visitId: VISIT_ID, occurredAt });

test("TC-F1-127: occurredAt a 25 horas en el pasado o el futuro, 400; a 23, se acepta", async () => {
  const { handler } = makeLambda();
  for (const hours of [-25, 25]) {
    const ev = await call(handler, "POST", `/sdl/${CODE_A}/events`, eventAt(shifted(hours)));
    assert.equal(ev.status, 400, `occurredAt ${hours}`);
    assert.ok(ev.json.message.includes("occurredAt"));
  }
  for (const hours of [-23, 23]) {
    assert.equal((await call(handler, "POST", `/sdl/${CODE_A}/events`, eventAt(shifted(hours)))).status, 200);
  }
});

test("TC-F1-127: años 0001 y 9999 se rechazan; el desfase con zona horaria se calcula en UTC", async () => {
  const { handler } = makeLambda();
  for (const value of ["0001-01-01T00:00:00Z", "9999-12-31T23:59:59Z"]) {
    assert.equal((await call(handler, "POST", `/sdl/${CODE_A}/events`, eventAt(value))).status, 400);
  }
  // 15:30Z de hoy escrito como 10:30 en UTC-5: el mismo instante.
  assert.equal((await call(handler, "POST", `/sdl/${CODE_A}/events`, eventAt("2026-11-27T10:30:00-05:00"))).status, 200);
});
