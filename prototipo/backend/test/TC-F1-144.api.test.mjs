// TC-F1-144 (CA-V29): el motivo se limpia con las categorías Unicode Cc y Cf, U+2028 y U+2029 (D-V35).
import assert from "node:assert/strict";
import test from "node:test";
import { call, CODE_A, makeLambda } from "./helpers.mjs";

const path = `/sdl/${CODE_A}/classifications/rec-01`;
const put = (handler, reason) => call(handler, "PUT", path, { classification: "incorrect", reason });

test("TC-F1-144: se quitan U+200B, U+200F, U+061C, U+2028 y U+FEFF y se conservan los saltos de línea", async () => {
  const { handler, store } = makeLambda();
  const r = await put(handler, "uno​ dos‏ tres؜ cuatro  cinco﻿\nseis  siete");
  assert.equal(r.status, 200);
  assert.equal(r.json.data.reason, "uno dos tres cuatro cinco\nseis siete");
  const [saved] = await store.listAnswers(`SDL#${CODE_A}`);
  assert.equal(saved.reason, "uno dos tres cuatro cinco\nseis siete");
});

test("TC-F1-144: el largo se mide después de limpiar", async () => {
  const { handler } = makeLambda();
  // Seis caracteres de los que cuatro son invisibles: quedan 2, bajo el mínimo de 5.
  assert.equal((await put(handler, "a​b‏﻿؜")).status, 400);
  // 300 visibles más invisibles: se acepta; 301 visibles: no.
  assert.equal((await put(handler, `${"a".repeat(300)}​​﻿`)).status, 200);
  assert.equal((await put(handler, "a".repeat(301))).status, 400);
});

test("TC-F1-144: la calificación aplica la misma limpieza y el sustituto suelto sigue dando 400", async () => {
  const { handler } = makeLambda();
  const r = await call(handler, "PUT", `/sdl/${CODE_A}/cost-ratings/rec-01`, { rating: "notCredible", reason: "no​ es﻿ creíble nunca" });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.reason, "no es creíble nunca");
  assert.equal((await put(handler, "motivo \ud800 roto")).status, 400);
});
