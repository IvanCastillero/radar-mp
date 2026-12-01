// TC-F1-117 (CA-V12): sin CORS en la Lambda y sin rutas fuera de V3.4.
import assert from "node:assert/strict";
import test from "node:test";
import { call, makeLambda } from "./helpers.mjs";

const hasCors = (headers) => Object.keys(headers).some((name) => name.toLowerCase().startsWith("access-control-"));

test("TC-F1-117: OPTIONS y las respuestas no fijan cabeceras CORS", async () => {
  const { handler } = makeLambda();
  const options = await call(handler, "OPTIONS", "/sdl/T4K2Q8M1ZP/answers", undefined, { headers: { origin: "https://ejemplo.invalid" } });
  assert.equal(options.status, 404);
  assert.equal(hasCors(options.headers), false);
  const get = await call(handler, "GET", "/sdl/T4K2Q8M1ZP/answers", undefined, { headers: { origin: "https://ejemplo.invalid" } });
  assert.equal(get.status, 200);
  assert.equal(hasCors(get.headers), false);
  const error = await call(handler, "GET", "/sdl/ZZZZZZZZZ9/answers");
  assert.equal(hasCors(error.headers), false);
});

test("TC-F1-117: las rutas no listadas dan 404", async () => {
  const { handler } = makeLambda();
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "toClient" });
  const cases = [
    ["DELETE", "/sdl/T4K2Q8M1ZP/classifications/rec-01"],
    ["DELETE", "/sdl/T4K2Q8M1ZP/answers"],
    ["GET", "/export"],
    ["GET", "/sdl/T4K2Q8M1ZP/events"],
    ["POST", "/sdl/T4K2Q8M1ZP/answers"],
    ["PUT", "/sdl/T4K2Q8M1ZP/events"],
    ["GET", "/sdl/T4K2Q8M1ZP/classifications/rec-01"],
    ["GET", "/sdl/T4K2Q8M1ZP/answers/"],
    ["PATCH", "/sdl/T4K2Q8M1ZP/classifications/rec-01"],
    ["GET", "/"],
  ];
  for (const [method, path] of cases) {
    const r = await call(handler, method, path, method === "GET" ? undefined : {});
    assert.equal(r.status, 404, `${method} ${path}`);
    assert.equal(r.json.success, false);
  }
});
