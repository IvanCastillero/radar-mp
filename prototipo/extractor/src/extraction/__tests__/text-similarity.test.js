import { describe, expect, it } from "vitest";
import { calculateSimilarity, normalizeText } from "../text-similarity.js";

describe("normalizeText", () => {
  it("quita tildes, mayúsculas y signos", () => {
    expect(normalizeText("  ¡Revisar la POLÍTICA, de respaldos!  ")).toBe("revisar la politica de respaldos");
  });
});

describe("calculateSimilarity", () => {
  it("devuelve 1 para textos que solo difieren en tildes, mayúsculas y signos", () => {
    expect(calculateSimilarity("Revisar la política.", "revisar la POLITICA!")).toBe(1);
  });

  it("calcula Jaccard sobre palabras únicas", () => {
    expect(calculateSimilarity("a b c d", "a b c e")).toBeCloseTo(3 / 5);
  });

  it("devuelve 0 si alguno no tiene palabras", () => {
    expect(calculateSimilarity("...", "hola")).toBe(0);
    expect(calculateSimilarity("...", "!!!")).toBe(0);
  });
});
