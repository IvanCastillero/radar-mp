// TC-F1-116 (CA-V13): los logs no guardan textos libres ni cabeceras; el error interno es genérico.
import assert from "node:assert/strict";
import test from "node:test";
import { createHandler } from "../src/index.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";
import { ALLOWED_IDS, call, httpEvent, makeLambda, FIXED_NOW } from "./helpers.mjs";

test("TC-F1-116: console.log no recibe el motivo ni la cabecera authorization", async () => {
  const spy = test.mock.method(console, "log", () => {});
  try {
    // Sin inyectar `log`: se usa el registro por defecto.
    const handler = createHandler({ store: createMemoryStore(), allowedIds: ALLOWED_IDS, now: () => FIXED_NOW });
    const event = httpEvent("PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01",
      { classification: "incorrect", reason: "texto-centinela" }, { headers: { authorization: "Bearer secreto-centinela" } });
    // Precondición: la cabecera sí viaja en el evento que recibe la Lambda; si no, la prueba no probaría nada.
    assert.equal(event.headers.authorization, "Bearer secreto-centinela");
    assert.equal(JSON.parse(event.body).reason, "texto-centinela");
    const response = await handler(event, { awsRequestId: "req-1" });
    assert.equal(response.statusCode, 200);
    const output = spy.mock.calls.map((c) => c.arguments.join(" ")).join("\n");
    assert.ok(output.length > 0, "debe escribir una línea de log");
    assert.ok(!output.includes("texto-centinela"));
    assert.ok(!output.includes("secreto-centinela"));
    assert.ok(!output.includes("authorization"));
  } finally {
    spy.mock.restore();
  }
});

test("TC-F1-116: una línea JSON por solicitud con requestId, ruta, código y estado", async () => {
  const { handler, logs } = makeLambda();
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "incorrect", reason: "texto-centinela" });
  await call(handler, "GET", "/sdl/ZZZZZZZZZ9/answers");
  assert.equal(logs.length, 2);
  const [first, second] = logs.map((line) => JSON.parse(line));
  assert.deepEqual(first, { level: "info", requestId: "req-1", route: "PUT /sdl/{code}/classifications/{recId}", code: "T4K2Q8M1ZP", status: 200 });
  assert.equal(second.status, 404);
  assert.equal(second.code, "ZZZZZZZZZ9");
  assert.equal(second.level, "warn");
  assert.ok(!logs.join("").includes("texto-centinela"));
});

test("TC-F1-116: un código con formato inválido no se escribe en el log", async () => {
  const { handler, logs } = makeLambda();
  await call(handler, "GET", "/sdl/valor-centinela/answers");
  assert.equal(JSON.parse(logs[0]).code, null);
  assert.ok(!logs[0].includes("centinela"));
});

test("TC-F1-116: ante un error del almacén responde 500 genérico sin stack ni mensaje", async () => {
  const store = createMemoryStore();
  store.putItem = async () => { throw new Error("detalle-interno-centinela"); };
  const { handler, logs } = makeLambda({ store });
  const r = await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "toClient" });
  assert.equal(r.status, 500);
  assert.equal(r.json.success, false);
  assert.equal(r.json.message, "No se pudo procesar la solicitud.");
  assert.equal(r.json.data, null);
  assert.ok(!r.raw.includes("detalle-interno-centinela"));
  assert.ok(!r.raw.includes("stack"));
  assert.ok(!logs.join("").includes("detalle-interno-centinela"));
  const line = JSON.parse(logs[0]);
  assert.equal(line.status, 500);
  assert.equal(line.level, "error");
});
