// Tabla de rutas y despacho. Solo GET, PUT y POST; las bajas serían PUT .../inactivate y esta API
// no tiene ninguna. No existe una ruta de exportación (D-V09).
import { CODE_PATTERN, RequestError, requireJsonContentType } from "./radar-mp.validation.mjs";

/** Rutas de V3.4. `action` es el nombre de la función del controlador. */
export const ROUTES = [
  { method: "GET", path: "/sdl/{code}/answers", action: "getAnswers" },
  { method: "PUT", path: "/sdl/{code}/classifications/{recId}", action: "putClassification" },
  { method: "PUT", path: "/sdl/{code}/cost-ratings/{recId}", action: "putCostRating" },
  { method: "PUT", path: "/sdl/{code}/cost-adjustments/{recId}", action: "putCostAdjustment" },
  { method: "PUT", path: "/sdl/{code}/searches/{clientId}", action: "putSearch" },
  { method: "POST", path: "/sdl/{code}/events", action: "postEvent" },
];

const GENERIC_ERROR = "No se pudo procesar la solicitud.";

const fail = (status, message) => ({ status, payload: { success: false, data: null, message } });

/**
 * Busca la ruta por método y ruta cruda. Los parámetros se toman del texto de la ruta sin
 * decodificar: un id con %3B no cumple el formato y se rechaza en la validación.
 * @param {string} method
 * @param {string} rawPath
 * @returns {{ route: object, params: Object<string, string> }|null}
 */
export function matchRoute(method, rawPath) {
  const parts = String(rawPath || "").split("/");
  for (const route of ROUTES) {
    const pattern = route.path.split("/");
    if (route.method !== method || pattern.length !== parts.length) {
      continue;
    }
    const params = {};
    const matches = pattern.every((segment, index) => {
      if (segment.startsWith("{")) {
        params[segment.slice(1, -1)] = parts[index];
        return parts[index] !== "";
      }
      return segment === parts[index];
    });
    if (matches) {
      return { route, params };
    }
  }
  return null;
}

/**
 * Despacha una solicitud al controlador y convierte cualquier falla en la respuesta correspondiente.
 * @param {object} controller Resultado de createController.
 * @param {{ method: string, path: string, rawBody: (string|null), contentType?: string }} request
 * @returns {Promise<{ status: number, payload: object, route: string, code: (string|null), errorName?: string }>}
 *   `route` es la plantilla de la ruta (nunca la ruta con ids) y `code` solo se devuelve si tiene formato válido.
 */
export async function dispatch(controller, { method, path, rawBody, contentType }) {
  const match = matchRoute(method, path);
  if (!match) {
    return { ...fail(404, "El recurso no existe."), route: "sin_ruta", code: null };
  }
  const label = `${match.route.method} ${match.route.path}`;
  const code = CODE_PATTERN.test(match.params.code) ? match.params.code : null;
  try {
    // PUT y POST exigen JSON declarado (D-V23); GET no lleva cuerpo.
    if (match.route.method !== "GET") {
      requireJsonContentType(contentType);
    }
    const result = await controller[match.route.action]({ params: match.params, rawBody });
    return { ...result, route: label, code };
  } catch (error) {
    if (error instanceof RequestError) {
      return { ...fail(error.status, error.message), route: label, code };
    }
    // El detalle del error no sale en la respuesta; solo su nombre llega al log.
    return { ...fail(500, GENERIC_ERROR), route: label, code, errorName: error?.name || "Error" };
  }
}
