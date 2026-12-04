// Controlador: aplica la validación, guarda o lee en el almacén y arma { success, data, message }.
// Identidad del SDL: el código de la ruta, que identifica pero no autentica (D-V02).
import {
  MESSAGES,
  RequestError,
  parseBody,
  validateAdjustmentBody,
  validateClassificationBody,
  validateCode,
  validateEvent,
  validateId,
  validateKnownId,
  validateRatingBody,
} from "./radar-mp.validation.mjs";

const TTL_DAYS = 120;
/** Tope de eventos por código (D-V15). */
export const EVENT_LIMIT = 5000;

/**
 * @param {{ store: object, allowedIds: object, now: () => Date, randomId: () => string }} deps
 *   `allowedIds` es el resultado de parseAllowedIds.
 * @returns {Object<string, (request: { params: object, rawBody: (string|null) }) => Promise<{ status: number, payload: object }>>}
 *   Una función por acción de la tabla de rutas.
 */
export function createController({ store, allowedIds, now, randomId }) {
  const ok = (data, message) => ({ status: 200, payload: { success: true, data, message } });
  const expiresAt = () => Math.floor(now().getTime() / 1000) + TTL_DAYS * 24 * 3600;

  // Guarda una respuesta o, si `remove` es true, borra el elemento (pending o ajustes vacíos).
  async function saveAnswer(pk, sk, attributes, remove) {
    if (remove) {
      await store.deleteItem(pk, sk);
      return;
    }
    await store.putItem({ pk, sk, ...attributes, updatedAt: now().toISOString(), expiresAt: expiresAt() });
  }

  return {
    async getAnswers({ params }) {
      const code = validateCode(params.code, allowedIds);
      const data = { classifications: {}, costRatings: {}, costAdjustments: {}, searches: {} };
      (await store.listAnswers(`SDL#${code}`)).forEach((item) => {
        const [, kind, id] = item.sk.split("#");
        if (kind === "classification") data.classifications[id] = { classification: item.classification, reason: item.reason };
        if (kind === "costRating") data.costRatings[id] = { rating: item.rating, reason: item.reason };
        if (kind === "costAdjustment") data.costAdjustments[id] = item.assumptions;
        if (kind === "search") data.searches[id] = item.searchedAt;
      });
      return ok(data, "Respuestas leídas.");
    },

    async putClassification({ params, rawBody }) {
      const body = parseBody(rawBody);
      const code = validateCode(params.code, allowedIds);
      const recId = validateKnownId(allowedIds[code].recommendations, validateId(params.recId, "recId"));
      const answer = validateClassificationBody(body);
      await saveAnswer(`SDL#${code}`, `ANSWER#classification#${recId}`, answer, answer.classification === "pending");
      return ok(answer, "Clasificación guardada.");
    },

    async putCostRating({ params, rawBody }) {
      const body = parseBody(rawBody);
      const code = validateCode(params.code, allowedIds);
      const recId = validateKnownId(allowedIds[code].recommendations, validateId(params.recId, "recId"));
      const answer = validateRatingBody(body);
      await saveAnswer(`SDL#${code}`, `ANSWER#costRating#${recId}`, answer, answer.rating === "pending");
      return ok(answer, "Calificación guardada.");
    },

    async putCostAdjustment({ params, rawBody }) {
      const body = parseBody(rawBody);
      const code = validateCode(params.code, allowedIds);
      const recId = validateKnownId(allowedIds[code].recommendations, validateId(params.recId, "recId"));
      const assumptions = validateAdjustmentBody(body);
      await saveAnswer(`SDL#${code}`, `ANSWER#costAdjustment#${recId}`, { assumptions }, Object.keys(assumptions).length === 0);
      return ok({ assumptions }, "Ajuste guardado.");
    },

    async putSearch({ params, rawBody }) {
      // El cuerpo ({}) debe ser un objeto JSON, pero se ignora: la hora la pone el servidor (D-V36).
      parseBody(rawBody);
      const code = validateCode(params.code, allowedIds);
      const clientId = validateKnownId(allowedIds[code].clients, validateId(params.clientId, "clientId"));
      const searchedAt = now().toISOString();
      await saveAnswer(`SDL#${code}`, `ANSWER#search#${clientId}`, { searchedAt }, false);
      return ok({ searchedAt }, "Búsqueda guardada.");
    },

    async postEvent({ params, rawBody }) {
      const body = parseBody(rawBody);
      const code = validateCode(params.code, allowedIds);
      const event = validateEvent(body, now());
      // Los ids del evento deben ser del código; se valida antes de reservar para no contar ni guardar (D-V34).
      if (event.recommendationId !== undefined) {
        validateKnownId(allowedIds[code].recommendations, event.recommendationId);
      }
      if (event.clientId !== undefined) {
        validateKnownId(allowedIds[code].clients, event.clientId);
      }
      // Incremento condicional en un solo paso: dos solicitudes simultáneas no pasan el tope (D-V15).
      const reserved = await store.reserveEvent(`SDL#${code}`, { limit: EVENT_LIMIT, expiresAt: expiresAt() });
      if (!reserved) {
        throw new RequestError(429, MESSAGES.eventLimit);
      }
      await store.putItem({
        pk: `SDL#${code}`,
        sk: `EVENT#${event.occurredAt}#${randomId()}`,
        ...event,
        receivedAt: now().toISOString(),
        expiresAt: expiresAt(),
      });
      return ok({ received: true }, "Evento recibido.");
    },
  };
}
