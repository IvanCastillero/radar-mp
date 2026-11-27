import { describe, expect, it } from "vitest";
import { extractRecommendations } from "../extract-recommendations.js";

function buildDocument(type, text, overrides = {}) {
  return { clientCode: "CLI-X", type, reference: `${type}-1`, date: null, text, status: "readable", ...overrides };
}

describe("extractRecommendations", () => {
  // TC-F1-03
  it("en un MP toma las viñetas bajo Recomendaciones y se detiene en el siguiente encabezado", () => {
    const text = [
      "Informe",
      "Recomendaciones:",
      "- Primera   acción",
      "* Segunda acción",
      "",
      "3. Tercera acción",
      "CONCLUSIONES",
      "Se recomienda algo que no es recomendación del informe.",
      "- Viñeta fuera de la sección",
    ].join("\n");
    const result = extractRecommendations(buildDocument("MP", text, { date: "2026-09-15" }));
    expect(result.map((entry) => entry.text)).toEqual(["Primera acción", "Segunda acción", "Tercera acción"]);
    expect(result[0].source).toMatchObject({ type: "MP", reference: "MP-1", date: "2026-09-15" });
  });

  it("acepta el encabezado en singular o en mayúsculas y se detiene en un encabezado terminado en dos puntos", () => {
    const text = "RECOMENDACIÓN\nHacer A\nOtros temas:\nHacer B";
    expect(extractRecommendations(buildDocument("MP", text)).map((entry) => entry.text)).toEqual(["Hacer A"]);
  });

  // TC-F1-03
  it("en un IN o SR toma las líneas con etiqueta, sin la etiqueta", () => {
    const text = [
      "Descripción: algo",
      "Se recomienda reiniciar el servicio.",
      "Pendiente: Validar el respaldo.",
      "Acción pendiente: Cambiar la batería.",
      "Recomendación: Reemplazar el módulo.",
      "Texto sin etiqueta.",
    ].join("\n");
    const result = extractRecommendations(buildDocument("IN", text));
    expect(result.map((entry) => entry.text)).toEqual([
      "reiniciar el servicio.",
      "Validar el respaldo.",
      "Cambiar la batería.",
      "Reemplazar el módulo.",
    ]);
    expect(result.map((entry) => entry.source.isPending)).toEqual([false, true, true, false]);
  });

  it("no usa las reglas de bitácora en un MP ni las de MP en una bitácora", () => {
    expect(extractRecommendations(buildDocument("MP", "Se recomienda algo"))).toEqual([]);
    expect(extractRecommendations(buildDocument("SR", "Recomendaciones:\n- Algo"))).toEqual([]);
  });

  it("ignora etiquetas sin contenido y documentos ilegibles", () => {
    expect(extractRecommendations(buildDocument("IN", "Pendiente:   "))).toEqual([]);
    expect(extractRecommendations(buildDocument("IN", "", { status: "unreadable" }))).toEqual([]);
  });
});
