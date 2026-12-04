// Adaptador de DynamoDB con la API de bajo nivel de @aws-sdk/client-dynamodb (viene con el runtime
// nodejs22.x; no se instala en local). El SDK se importa la primera vez que se usa, para que las
// pruebas puedan cargar este módulo sin tenerlo. Misma interfaz que memory-store.mjs.

/** Clave del contador de eventos de cada código (D-V15); igual que en memory-store.mjs. */
const EVENT_COUNTER_SK = "COUNTER#events";

/**
 * Convierte un valor de JavaScript en un atributo tipado de DynamoDB.
 * @param {*} value string, number, boolean, null, arreglo u objeto simple.
 * @returns {object}
 */
function toAttribute(value) {
  if (value === null) return { NULL: true };
  if (typeof value === "string") return { S: value };
  if (typeof value === "number") return { N: String(value) };
  if (typeof value === "boolean") return { BOOL: value };
  if (Array.isArray(value)) return { L: value.map(toAttribute) };
  if (typeof value === "object") return { M: toAttributes(value) };
  throw new TypeError("Tipo de dato no soportado para DynamoDB.");
}

/**
 * Convierte un objeto en el mapa de atributos de un elemento; omite las propiedades undefined.
 * @param {Object<string, *>} item
 * @returns {Object<string, object>}
 */
export function toAttributes(item) {
  const attributes = {};
  Object.entries(item).forEach(([key, value]) => {
    if (value !== undefined) {
      attributes[key] = toAttribute(value);
    }
  });
  return attributes;
}

function fromAttribute(attribute) {
  if ("S" in attribute) return attribute.S;
  if ("N" in attribute) return Number(attribute.N);
  if ("BOOL" in attribute) return attribute.BOOL;
  if ("NULL" in attribute) return null;
  if ("L" in attribute) return attribute.L.map(fromAttribute);
  if ("M" in attribute) return fromAttributes(attribute.M);
  throw new TypeError("Atributo de DynamoDB no soportado.");
}

/**
 * Inverso de toAttributes.
 * @param {Object<string, object>} attributes
 * @returns {Object<string, *>}
 */
export function fromAttributes(attributes) {
  return Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, fromAttribute(value)]));
}

/**
 * Crea el almacén sobre una tabla de DynamoDB.
 * @param {{ tableName: string, client?: { send: Function }, sdk?: object }} options `client` y `sdk`
 *   permiten sustituir el SDK; por defecto se importa @aws-sdk/client-dynamodb del runtime.
 * @returns {{
 *   putItem: (item: object) => Promise<void>,
 *   deleteItem: (pk: string, sk: string) => Promise<void>,
 *   reserveEvent: (pk: string, options: { limit: number, expiresAt: number }) => Promise<boolean>,
 *   listAnswers: (pk: string) => Promise<object[]>,
 *   listAll: () => Promise<object[]>,
 * }}
 */
export function createDynamoStore({ tableName, client, sdk }) {
  if (!tableName) {
    throw new Error("TABLE_NAME no está definido.");
  }
  let loaded;
  // El cliente se crea una vez por contenedor de la Lambda y se reutiliza entre invocaciones.
  const load = async () => {
    if (!loaded) {
      const lib = sdk || await import("@aws-sdk/client-dynamodb");
      loaded = { lib, client: client || new lib.DynamoDBClient({}) };
    }
    return loaded;
  };

  // Recorre todas las páginas: Query y Scan devuelven como máximo 1 MB por llamada.
  async function collect(Command, input) {
    const { lib, client: db } = await load();
    const result = [];
    let startKey;
    do {
      const page = await db.send(new lib[Command]({ ...input, TableName: tableName, ExclusiveStartKey: startKey }));
      (page.Items || []).forEach((item) => result.push(fromAttributes(item)));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return result;
  }

  return {
    /** PutItem reemplaza el elemento completo con la misma pk y sk. */
    async putItem(item) {
      const { lib, client: db } = await load();
      await db.send(new lib.PutItemCommand({ TableName: tableName, Item: toAttributes(item) }));
    },
    async deleteItem(pk, sk) {
      const { lib, client: db } = await load();
      await db.send(new lib.DeleteItemCommand({ TableName: tableName, Key: toAttributes({ pk, sk }) }));
    },
    /**
     * Cuenta un evento con un UpdateItem condicional (D-V15): la condición y el incremento ocurren en
     * un solo paso en DynamoDB, así que dos solicitudes simultáneas no pasan el tope. `expiresAt`
     * hace que el contador venza con los demás elementos.
     * @returns {Promise<boolean>} false si el código ya alcanzó el tope.
     */
    async reserveEvent(pk, { limit, expiresAt }) {
      const { lib, client: db } = await load();
      try {
        await db.send(new lib.UpdateItemCommand({
          TableName: tableName,
          Key: toAttributes({ pk, sk: EVENT_COUNTER_SK }),
          // «count» es palabra reservada de DynamoDB: se usa un alias.
          UpdateExpression: "ADD #count :one SET expiresAt = :expiresAt",
          ConditionExpression: "attribute_not_exists(#count) OR #count < :limit",
          ExpressionAttributeNames: { "#count": "count" },
          ExpressionAttributeValues: toAttributes({ ":one": 1, ":limit": limit, ":expiresAt": expiresAt }),
        }));
        return true;
      } catch (error) {
        if (error?.name === "ConditionalCheckFailedException") {
          return false;
        }
        throw error;
      }
    },
    /** Query por pk con prefijo ANSWER# en sk; los eventos no se leen. */
    async listAnswers(pk) {
      return collect("QueryCommand", {
        KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
        ExpressionAttributeValues: toAttributes({ ":pk": pk, ":prefix": "ANSWER#" }),
      });
    },
    /** Scan paginado de toda la tabla, solo para la exportación (D-V09). */
    async listAll() {
      return collect("ScanCommand", {});
    },
  };
}
