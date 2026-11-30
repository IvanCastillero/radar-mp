// Almacén en memoria para las pruebas. Misma interfaz que el adaptador de DynamoDB (radar-mp.db.mjs).
// Guarda copias para que un cambio fuera del almacén no altere lo guardado, como haría una base real.

/** Clave del contador de eventos de cada código (D-V15). */
export const EVENT_COUNTER_SK = "COUNTER#events";

const keyOf = (pk, sk) => `${pk}\u0000${sk}`;
const compareItems = (a, b) => (a.pk === b.pk ? a.sk.localeCompare(b.sk) : a.pk.localeCompare(b.pk));

/**
 * @returns {{
 *   putItem: (item: object) => Promise<void>,
 *   deleteItem: (pk: string, sk: string) => Promise<void>,
 *   reserveEvent: (pk: string, options: { limit: number, expiresAt: number }) => Promise<boolean>,
 *   listAnswers: (pk: string) => Promise<object[]>,
 *   listAll: () => Promise<object[]>,
 * }}
 */
export function createMemoryStore() {
  const items = new Map();
  const copy = (item) => structuredClone(item);

  return {
    /** Reemplaza el elemento completo con la misma pk y sk. */
    async putItem(item) {
      items.set(keyOf(item.pk, item.sk), copy(item));
    },
    /** Borra el elemento; si no existe, no hace nada. */
    async deleteItem(pk, sk) {
      items.delete(keyOf(pk, sk));
    },
    /**
     * Cuenta un evento si el código no llegó al tope. Devuelve false, sin contar, si ya lo alcanzó.
     * Lee y escribe sin esperas intermedias, así que es atómico dentro de un proceso.
     */
    async reserveEvent(pk, { limit, expiresAt }) {
      const key = keyOf(pk, EVENT_COUNTER_SK);
      const count = items.get(key)?.count ?? 0;
      if (count >= limit) {
        return false;
      }
      items.set(key, { pk, sk: EVENT_COUNTER_SK, count: count + 1, expiresAt });
      return true;
    },
    /** Respuestas (sk con prefijo ANSWER#) de un pk, ordenadas por sk. Los eventos no se incluyen. */
    async listAnswers(pk) {
      return [...items.values()]
        .filter((item) => item.pk === pk && item.sk.startsWith("ANSWER#"))
        .sort(compareItems)
        .map(copy);
    },
    /** Todos los elementos, para la exportación. */
    async listAll() {
      return [...items.values()].sort(compareItems).map(copy);
    },
  };
}
