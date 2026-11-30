// Backend falso con estado para las pruebas de la versión 5: imita las rutas de V3.4 sobre un
// `fetch` simulado y sirve los conjuntos de datos de /data/sdl/<CÓDIGO>.json.

export const FAKE_API_URL = "https://api.ejemplo.test";

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function envelope(data, status = 200) {
  return jsonResponse({ success: status < 400, data, message: status < 400 ? "" : "Error simulado." }, status);
}

/**
 * Crea el backend falso.
 * @param {{ datasets: Object<string, object>, answers?: Object<string, object> }} options `datasets` por código;
 *   `answers` son las respuestas guardadas por código, con la forma de GET /sdl/{code}/answers.
 * @returns {{ fetch: function, calls: object[], events: object[], answers: object,
 *   failWith: (null|"status"|"network"|"throttled"), failOnly: (function(object): boolean) }}
 */
export function createFakeBackend({ datasets, answers = {} }) {
  const backend = {
    calls: [],
    events: [],
    answers,
    // "status" responde 500, "throttled" responde 429 y "network" rechaza el fetch; failOnly limita qué llamadas fallan.
    failWith: null,
    failOnly: () => true,
    // D-V36: la hora de la búsqueda es la del servidor; se ignora cualquier searchedAt del cliente.
    serverNow: "2026-11-27T12:00:00.000Z",
  };

  const emptyAnswers = () => ({ classifications: {}, costRatings: {}, costAdjustments: {}, searches: {} });

  function save(code, group, id, value, shouldDelete) {
    backend.answers[code] = backend.answers[code] || emptyAnswers();
    if (shouldDelete) {
      delete backend.answers[code][group][id];
    } else {
      backend.answers[code][group][id] = value;
    }
  }

  function route(call) {
    const { method, path, body } = call;
    const match = /^\/sdl\/([A-Z0-9]{10,12})\/(answers|events|classifications|cost-ratings|cost-adjustments|searches)(?:\/([\w-]+))?$/.exec(path);
    if (!match) {
      return envelope(null, 404);
    }
    const [, code, resource, id] = match;
    if (method === "GET" && resource === "answers") {
      return envelope(backend.answers[code] || emptyAnswers());
    }
    if (method === "POST" && resource === "events") {
      backend.events.push(body);
      return envelope({ received: true });
    }
    if (method !== "PUT") {
      return envelope(null, 404);
    }
    if (resource === "classifications") {
      save(code, "classifications", id, body, body.classification === "pending");
    } else if (resource === "cost-ratings") {
      save(code, "costRatings", id, body, body.rating === "pending");
    } else if (resource === "cost-adjustments") {
      save(code, "costAdjustments", id, body.assumptions, Object.keys(body.assumptions).length === 0);
    } else if (resource === "searches") {
      save(code, "searches", id, backend.serverNow, false);
      return envelope({ searchedAt: backend.serverNow });
    }
    return envelope(body);
  }

  backend.fetch = async (url, options = {}) => {
    const text = String(url);
    const dataMatch = /^\/data\/sdl\/([A-Z0-9]{10,12})\.json$/.exec(text);
    if (dataMatch) {
      const body = datasets[dataMatch[1]];
      return body === undefined ? jsonResponse({}, 403) : jsonResponse(body);
    }
    if (!text.startsWith(FAKE_API_URL)) {
      return jsonResponse({}, 403);
    }
    const call = {
      method: options.method,
      path: text.slice(FAKE_API_URL.length),
      body: options.body ? JSON.parse(options.body) : undefined,
      options,
    };
    backend.calls.push(call);
    if (backend.failWith && backend.failOnly(call)) {
      if (backend.failWith === "network") {
        throw new TypeError("Fallo de red simulado");
      }
      return envelope(null, backend.failWith === "throttled" ? 429 : 500);
    }
    return route(call);
  };

  return backend;
}
