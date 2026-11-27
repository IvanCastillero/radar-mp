import { describe, expect, it } from "vitest";
import { deduplicateRecommendations } from "../deduplicate-recommendations.js";

function buildEntry(text, type, reference) {
  return { text, source: { type, reference, date: null, isPending: false } };
}

describe("deduplicateRecommendations", () => {
  // TC-F1-06
  it("fusiona textos que solo difieren en tildes, mayúsculas y puntuación, con las dos fuentes", () => {
    const result = deduplicateRecommendations([
      buildEntry("Revisar la política de respaldos.", "MP", "MP-1"),
      buildEntry("revisar la POLITICA de respaldos!", "IN", "IN-1"),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe("Revisar la política de respaldos.");
    expect(result[0].sources.map((source) => source.reference)).toEqual(["MP-1", "IN-1"]);
  });

  it("fusiona con similitud de 0.8 o más y separa con menos", () => {
    const base = "uno dos tres cuatro";
    const result = deduplicateRecommendations([
      buildEntry(base, "IN", "IN-1"),
      buildEntry(`${base} cinco`, "IN", "IN-2"), // 4/5 = 0.8
      buildEntry("uno dos tres seis siete", "IN", "IN-3"), // 3/6 = 0.5
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].sources).toHaveLength(2);
  });

  it("no repite una fuente si el mismo documento menciona dos veces la recomendación", () => {
    const result = deduplicateRecommendations([
      buildEntry("Hacer algo", "IN", "IN-1"),
      buildEntry("Hacer algo", "IN", "IN-1"),
    ]);
    expect(result[0].sources).toHaveLength(1);
  });

  it("devuelve lista vacía si no hay entradas", () => {
    expect(deduplicateRecommendations([])).toEqual([]);
  });
});
