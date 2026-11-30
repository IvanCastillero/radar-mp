import { ServiceError } from "api/service-error.js";

const TIMEOUT_MS = 10000;
// Texto genérico: el detalle de la falla (red, estado, cuerpo) nunca llega a la pantalla.
const GENERIC_MESSAGE = "No se pudo completar la solicitud. Intente de nuevo.";

/**
 * Crea un cliente HTTP sobre fetch para el backend de la versión 5 (D-V06): JSON, sin cookies ni
 * credenciales y con tiempo límite. Cualquier falla se convierte en ServiceError con apiMessage genérico.
 * @param {{ baseUrl?: string, fetchFn?: function, timeoutMs?: number }} [options] La URL base y fetch
 *   son inyectables para pruebas; por omisión se leen al llamar (VITE_RADAR_API_URL y el fetch global).
 * @returns {{ get: function(string): Promise<*>, put: function(string, object): Promise<*>,
 *   post: function(string, object): Promise<*> }} Cada función devuelve el `data` de la respuesta.
 */
export function createApiClient({ baseUrl, fetchFn, timeoutMs = TIMEOUT_MS } = {}) {
  async function request(method, path, body) {
    const base = baseUrl === undefined ? import.meta.env.VITE_RADAR_API_URL : baseUrl;
    const send = fetchFn || fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let status = 500;
    let gotResponse = false;
    try {
      const options = { method, credentials: "omit", signal: controller.signal };
      if (body !== undefined) {
        options.headers = { "content-type": "application/json" };
        options.body = JSON.stringify(body);
      }
      const response = await send(`${String(base).replace(/\/+$/, "")}${path}`, options);
      gotResponse = true;
      status = response.status;
      const payload = await response.json();
      if (!response.ok || !payload || payload.success === false) {
        throw new Error("Respuesta no exitosa");
      }
      return payload.data;
    } catch {
      // Un tiempo agotado se distingue del resto solo por el estado; el mensaje es el mismo.
      const failure = new ServiceError("apiClient", controller.signal.aborted ? 504 : (status >= 400 ? status : 500), GENERIC_MESSAGE);
      // El tipo de falla no llega a la pantalla; permite al service decidir si reintenta (D-V28).
      failure.network = !gotResponse && !controller.signal.aborted;
      throw failure;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    get: (path) => request("GET", path),
    put: (path, body) => request("PUT", path, body),
    post: (path, body) => request("POST", path, body),
  };
}

/** Cliente por omisión, con la URL de VITE_RADAR_API_URL. */
export const apiClient = createApiClient();
