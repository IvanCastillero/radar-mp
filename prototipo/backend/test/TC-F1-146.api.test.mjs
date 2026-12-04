// TC-F1-146 (CA-V30): la hora de la búsqueda la pone el servidor (D-V36).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, FIXED_NOW, makeLambda } from "./helpers.mjs";

const path = `/sdl/${CODE_A}/searches/cli-01`;

test("TC-F1-146: con {} guarda y devuelve la hora del reloj inyectado", async () => {
  const { handler, store } = makeLambda();
  const r = await call(handler, "PUT", path, {});
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.data, { searchedAt: FIXED_NOW.toISOString() });
  const [item] = await store.listAnswers(`SDL#${CODE_A}`);
  assert.equal(item.searchedAt, FIXED_NOW.toISOString());
  assert.equal((await call(handler, "GET", `/sdl/${CODE_A}/answers`)).json.data.searches["cli-01"], FIXED_NOW.toISOString());
});

test("TC-F1-146: un searchedAt del cliente se ignora, sea antiguo, futuro o inválido", async () => {
  for (const searchedAt of ["2001-01-01T00:00:00.000Z", "9999-12-31T23:59:59Z", "basura"]) {
    const { handler, store } = makeLambda();
    const r = await call(handler, "PUT", path, { searchedAt });
    assert.equal(r.status, 200, searchedAt);
    assert.deepEqual(r.json.data, { searchedAt: FIXED_NOW.toISOString() });
    assert.equal((await store.listAnswers(`SDL#${CODE_A}`))[0].searchedAt, FIXED_NOW.toISOString());
  }
});

test("TC-F1-146: sigue exigiendo código, clientId de la lista y JSON", async () => {
  const { handler, store } = makeLambda();
  assert.equal((await call(handler, "PUT", `/sdl/${CODE_A}/searches/c99`, {})).status, 404);
  assert.equal((await call(handler, "PUT", path, {}, { noContentType: true })).status, 400);
  assert.equal((await call(handler, "PUT", path, "no es json")).status, 400);
  assert.equal((await store.listAll()).length, 0);
});
