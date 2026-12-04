// Handler de la Lambda HTTP del prototipo Radar MP (D-V04, revisión 5.2). Atiende solo eventos de la
// HTTP API de API Gateway (payload 2.0): las rutas de V3.4. No exporta: la exportación es de
// ExportFunction (export-handler.mjs, D-V20).
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { createController } from "./radar-mp.controller.mjs";
import { createDynamoStore } from "./radar-mp.db.mjs";
import { dispatch } from "./radar-mp.routes.mjs";
import { MAX_BASE64_CHARS, parseAllowedIds } from "./radar-mp.validation.mjs";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

// Un evento es HTTP si trae cualquiera de las marcas de API Gateway. Así, un cuerpo o un campo
// `action` dentro de un evento HTTP jamás se interpreta como otra cosa.
const isHttpEvent = (event) => Boolean(event && typeof event === "object"
  && (event.requestContext || event.routeKey || event.rawPath));

// API Gateway pone los nombres de cabecera en minúsculas; se busca sin distinguir por si acaso.
function headerValue(event, name) {
  const key = Object.keys(event.headers || {}).find((candidate) => candidate.toLowerCase() === name);
  return key === undefined ? undefined : event.headers[key];
}

// Devuelve null (que el validador rechaza con 400) si no hay cuerpo o si el base64 excede el tope:
// se mide antes de decodificar para no reservar memoria con cuerpos enormes (D-V23).
function decodeBody(event) {
  if (typeof event.body !== "string") {
    return null;
  }
  if (!event.isBase64Encoded) {
    return event.body;
  }
  return event.body.length > MAX_BASE64_CHARS ? null : Buffer.from(event.body, "base64").toString("utf8");
}

// warn en 4xx y 429: los abusos y los límites se ven en los logs sin confundirse con fallas (D-V28).
function levelOf(status) {
  if (status >= 500) {
    return "error";
  }
  return status >= 400 ? "warn" : "info";
}

const httpError = (statusCode, message) => ({
  statusCode,
  headers: JSON_HEADERS,
  body: JSON.stringify({ success: false, data: null, message }),
  isBase64Encoded: false,
});

/**
 * Lee y valida allowed-ids.json (D-V14).
 * @param {string|URL} [file] Ruta del archivo; por defecto el de esta carpeta, que genera build-allowed-ids.mjs.
 * @returns {object} El contenido, para createHandler.
 * @throws {Error} Si falta o no es JSON.
 */
export function loadAllowedIds(file = new URL("./allowed-ids.json", import.meta.url)) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw new Error("No se pudo leer allowed-ids.json: corra deploy/build-allowed-ids.mjs antes de sam build.");
  }
}

/**
 * Crea el handler con sus dependencias (inyectables para las pruebas).
 * @param {{
 *   store: object,
 *   allowedIds: Object<string, { recommendations: string[], clients: string[] }>,
 *   now?: () => Date,
 *   log?: (line: string) => void,
 *   randomId?: () => string,
 * }} deps `store` tiene la interfaz de memory-store.mjs; `allowedIds` es el contenido de allowed-ids.json (D-V14).
 * @returns {(event: object, context?: object) => Promise<object>}
 * @throws {Error} Si allowedIds falta, está vacío o tiene códigos o ids con formato inválido.
 */
export function createHandler({ store, allowedIds, now = () => new Date(), log = (line) => console.log(line), randomId = randomUUID }) {
  const controller = createController({ store, allowedIds: parseAllowedIds(allowedIds), now, randomId });

  async function handleHttp(event, context) {
    const method = String(event.requestContext?.http?.method || "").toUpperCase();
    const result = await dispatch(controller, {
      method,
      path: event.rawPath,
      rawBody: decodeBody(event),
      contentType: headerValue(event, "content-type"),
    });
    // Una línea por solicitud: solo identificadores técnicos, nunca cuerpo, motivos ni cabeceras.
    const line = {
      level: levelOf(result.status),
      requestId: event.requestContext?.requestId ?? context?.awsRequestId ?? null,
      route: result.route,
      code: result.code,
      status: result.status,
    };
    if (result.errorName) {
      line.errorName = result.errorName;
    }
    log(JSON.stringify(line));
    // Sin cabeceras CORS: las pone API Gateway.
    return { statusCode: result.status, headers: JSON_HEADERS, body: JSON.stringify(result.payload), isBase64Encoded: false };
  }

  return async function handler(event, context) {
    try {
      if (!isHttpEvent(event)) {
        // Esta función solo atiende la HTTP API; una invocación directa (por ejemplo { action: "export" }) no hace nada.
        log(JSON.stringify({ level: "warn", requestId: context?.awsRequestId ?? null, route: "no_http", code: null, status: 400 }));
        return httpError(400, "La solicitud no es válida.");
      }
      return await handleHttp(event, context);
    } catch (error) {
      // Falla fuera del despacho: respuesta genérica, sin detalle.
      log(JSON.stringify({ level: "error", requestId: context?.awsRequestId ?? null, route: "error", code: null, status: 500, errorName: error?.name || "Error" }));
      return httpError(500, "No se pudo procesar la solicitud.");
    }
  };
}

let defaultHandler;

/**
 * Punto de entrada de la Lambda. Carga allowed-ids.json y arma el almacén de DynamoDB con TABLE_NAME
 * en la primera invocación de cada contenedor (así importar este módulo no tiene efectos); sin el
 * archivo, o vacío, falla en cada invocación en lugar de aceptar cualquier id.
 * @param {object} event
 * @param {object} [context]
 * @returns {Promise<object>}
 */
export async function handler(event, context) {
  if (!defaultHandler) {
    defaultHandler = createHandler({
      store: createDynamoStore({ tableName: process.env.TABLE_NAME }),
      allowedIds: loadAllowedIds(),
    });
  }
  return defaultHandler(event, context);
}
