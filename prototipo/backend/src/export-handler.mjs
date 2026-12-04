// ExportFunction (D-V20): lee toda la tabla, arma el CSV o el JSON y lo escribe en el bucket privado de
// exportaciones. No tiene evento HTTP: solo la invoca quien tenga permiso de IAM (aws lambda invoke).
// Devuelve { bucket, key }; el archivo se descarga con `aws s3 cp`, sin el límite de 6 MB de la respuesta.
import { buildExport } from "./export.mjs";
import { createDynamoStore } from "./radar-mp.db.mjs";

const CONTENT_TYPES = {
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
};

/**
 * Escritor de S3 con @aws-sdk/client-s3, que viene con el runtime nodejs22.x. Se importa la primera
 * vez que se usa para que las pruebas carguen este módulo sin tenerlo.
 * @returns {{ putObject: (object: { bucket: string, key: string, body: string, contentType: string }) => Promise<void> }}
 */
export function createS3Writer() {
  let loaded;
  return {
    async putObject({ bucket, key, body, contentType }) {
      if (!loaded) {
        const lib = await import("@aws-sdk/client-s3");
        loaded = { lib, client: new lib.S3Client({}) };
      }
      // El cifrado SSE-S3 lo aplica el bucket por defecto.
      await loaded.client.send(new loaded.lib.PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
    },
  };
}

/**
 * Crea el handler de exportación con sus dependencias (inyectables para las pruebas).
 * @param {{
 *   store: { listAll: () => Promise<object[]> },
 *   writer: { putObject: Function },
 *   bucket: string,
 *   now?: () => Date,
 *   log?: (line: string) => void,
 * }} deps
 * @returns {(event: object, context?: object) => Promise<{ bucket: string, key: string }|{ success: false, data: null, message: string }>}
 * @throws {Error} Si no hay bucket.
 */
export function createExportHandler({ store, writer, bucket, now = () => new Date(), log = (line) => console.log(line) }) {
  if (!bucket) {
    throw new Error("EXPORT_BUCKET no está definido.");
  }
  const reject = (message) => ({ success: false, data: null, message });
  // Una línea JSON por invocación, sin datos exportados.
  const write = (context, status, extra = {}) => log(JSON.stringify({
    level: status >= 500 ? "error" : "info", requestId: context?.awsRequestId ?? null, route: "export", code: null, status, ...extra,
  }));

  return async function exportHandler(event, context) {
    const isExport = event !== null && typeof event === "object" && event.action === "export";
    if (!isExport) {
      write(context, 400);
      return reject("La acción no es válida.");
    }
    if (event.format !== "csv" && event.format !== "json") {
      write(context, 400);
      return reject("El formato no es válido: use csv o json.");
    }
    try {
      const { fileName, content } = buildExport(await store.listAll(), event.format, now());
      await writer.putObject({ bucket, key: fileName, body: content, contentType: CONTENT_TYPES[event.format] });
      write(context, 200);
      return { bucket, key: fileName };
    } catch (error) {
      // Sin detalle del error en la respuesta ni en el log: solo su nombre.
      write(context, 500, { errorName: error?.name || "Error" });
      return reject("No se pudo procesar la solicitud.");
    }
  };
}

let defaultHandler;

/**
 * Punto de entrada de ExportFunction. Arma el almacén y el escritor con TABLE_NAME y EXPORT_BUCKET
 * en la primera invocación de cada contenedor.
 * @param {object} event `{ action: "export", format: "csv" | "json" }`
 * @param {object} [context]
 * @returns {Promise<object>}
 */
export async function handler(event, context) {
  if (!defaultHandler) {
    defaultHandler = createExportHandler({
      store: createDynamoStore({ tableName: process.env.TABLE_NAME }),
      writer: createS3Writer(),
      bucket: process.env.EXPORT_BUCKET,
    });
  }
  return defaultHandler(event, context);
}
