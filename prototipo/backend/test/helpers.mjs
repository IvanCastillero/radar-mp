// Utilidades de las pruebas: arman la Lambda con el almacén en memoria y eventos de API Gateway (payload 2.0).
import { createHandler } from "../src/index.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";

export const FIXED_NOW = new Date("2026-11-27T15:30:00.000Z");
export const VISIT_ID = "123e4567-e89b-42d3-a456-426614174000";
export const CODE_A = "T4K2Q8M1ZP";
export const CODE_B = "T9Q7W3R5XN";

/** Lista blanca de pruebas (D-V14): `rec-t9q7` y `cli-t9q7` solo existen en el código B. */
export const ALLOWED_IDS = {
  [CODE_A]: {
    recommendations: ["rec-01", "rec-02", "rec-t4k2", "a".repeat(40)],
    clients: ["cli-01", "cli-02"],
  },
  [CODE_B]: {
    recommendations: ["rec-01", "rec-09", "rec-t9q7"],
    clients: ["cli-01", "cli-t9q7"],
  },
};

/** Arma la Lambda con almacén en memoria, hora fija y logs capturados. */
export function makeLambda({ store = createMemoryStore(), allowedIds = ALLOWED_IDS, now = FIXED_NOW } = {}) {
  const logs = [];
  const handler = createHandler({ store, allowedIds, now: () => now, log: (line) => logs.push(line) });
  return { handler, store, logs };
}

/** Evento HTTP API 2.0. `body` puede ser objeto (se serializa) o texto (se envía tal cual). */
export function httpEvent(method, path, body, extra = {}) {
  const hasBody = body !== undefined;
  const headers = extra.noContentType ? { ...(extra.headers || {}) } : { "content-type": "application/json", ...(extra.headers || {}) };
  return {
    version: "2.0",
    routeKey: `${method} ${path}`,
    rawPath: path,
    headers,
    requestContext: { requestId: "req-1", http: { method, path } },
    body: hasBody ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    isBase64Encoded: false,
  };
}

/** Invoca la Lambda con un evento HTTP y devuelve estado, cuerpo ya interpretado y cabeceras. */
export async function call(handler, method, path, body, extra) {
  const response = await handler(httpEvent(method, path, body, extra), { awsRequestId: "req-1" });
  return {
    status: response.statusCode,
    headers: response.headers || {},
    raw: response.body,
    json: JSON.parse(response.body),
  };
}
