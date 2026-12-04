// Utilidades de las pruebas de ExportFunction: almacén en memoria y escritor de S3 falso.
import { createExportHandler } from "../src/export-handler.mjs";
import { createMemoryStore } from "../src/memory-store.mjs";
import { call, FIXED_NOW, VISIT_ID } from "./helpers.mjs";

/** Arma el handler de exportación con un escritor que guarda en `written` en lugar de llamar a S3. */
export function makeExportHandler({ store = createMemoryStore(), bucket = "bucket-exportaciones-prueba" } = {}) {
  const written = [];
  const writer = { putObject: async (object) => { written.push(object); } };
  const logs = [];
  const exportHandler = createExportHandler({ store, writer, bucket, now: () => FIXED_NOW, log: (line) => logs.push(line) });
  return { exportHandler, store, written, logs };
}

/** Guarda respuestas y un evento por la Lambda HTTP para tener qué exportar. */
export async function seed(handler) {
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/classifications/rec-01", { classification: "incorrect", reason: "=SUMA(A1)" });
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/cost-ratings/rec-01", { rating: "notCredible", reason: "Motivo con \"comillas\", y coma" });
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/cost-adjustments/rec-01", { assumptions: { probability: [10, 40], hourlyCost: null } });
  await call(handler, "PUT", "/sdl/T4K2Q8M1ZP/searches/cli-01", {});
  await call(handler, "PUT", "/sdl/T9Q7W3R5XN/classifications/rec-09", { classification: "toClient" });
  await call(handler, "POST", "/sdl/T9Q7W3R5XN/events", {
    type: "classification_saved", visitId: VISIT_ID, occurredAt: "2026-11-27T11:00:00.000Z", recommendationId: "rec-09", value: "toClient",
  });
}

