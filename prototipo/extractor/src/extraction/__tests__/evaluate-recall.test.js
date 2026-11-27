import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildDataset } from "../build-dataset.js";
import { evaluateRecall } from "../evaluate-recall.js";
import { readDocuments } from "../read-documents.js";

const SAMPLE_DIR = fileURLToPath(new URL("../../../test-fixtures/sample", import.meta.url));
const REFERENCE_FILE = fileURLToPath(new URL("../../../test-fixtures/reference.json", import.meta.url));

function buildSmallDataset(text) {
  return {
    clients: [{ id: "c1", code: "CLI-A", name: "Cliente Alfa", segment: "Value" }],
    recommendations: [{ id: "r01", clientId: "c1", text }],
  };
}

const TWENTY_WORDS = Array.from({ length: 20 }, (_, index) => `palabra${index}`);

describe("evaluateRecall", () => {
  // TC-F1-04
  it("calcula la cobertura sobre la lista de referencia de la muestra", () => {
    const dataset = buildDataset(readDocuments(SAMPLE_DIR));
    const reference = JSON.parse(readFileSync(REFERENCE_FILE, "utf8"));
    const result = evaluateRecall(dataset, reference);
    expect(result.total).toBe(6);
    expect(result.found).toBe(5);
    expect(result.recall).toBeCloseTo(5 / 6);
    expect(result.missing).toEqual([{ clientCode: "CLI-A", text: "Renovar el certificado digital del portal antes de su vencimiento." }]);
    expect(result.byClient).toEqual([
      { clientCode: "CLI-A", total: 4, found: 3, missingCount: 1 },
      { clientCode: "CLI-B", total: 2, found: 2, missingCount: 0 },
    ]);
  });

  // TC-F1-05
  it("cuenta como encontrada una referencia con similitud 0.85 y como faltante una con 0.5", () => {
    const dataset = buildSmallDataset(TWENTY_WORDS.join(" "));
    const near = TWENTY_WORDS.slice(0, 17).join(" "); // 17 de 20 palabras: 0.85
    const far = TWENTY_WORDS.slice(0, 10).join(" "); // 10 de 20 palabras: 0.5
    const result = evaluateRecall(dataset, [{ clientCode: "CLI-A", text: near }, { clientCode: "CLI-A", text: far }]);
    expect(result.found).toBe(1);
    expect(result.missing.map((entry) => entry.text)).toEqual([far]);
  });

  it("cuenta como encontrada una referencia con similitud exacta de 0.8", () => {
    const result = evaluateRecall(buildSmallDataset("uno dos tres cuatro"), [{ clientCode: "CLI-A", text: "uno dos tres cuatro cinco" }]);
    expect(result.found).toBe(1);
  });

  it("no busca una referencia en las recomendaciones de otro cliente ni de un código desconocido", () => {
    const dataset = buildSmallDataset("Hacer algo importante");
    const result = evaluateRecall(dataset, [{ clientCode: "CLI-Z", text: "Hacer algo importante" }]);
    expect(result).toMatchObject({ total: 1, found: 0 });
  });

  it("devuelve recall null si la referencia está vacía", () => {
    expect(evaluateRecall(buildSmallDataset("a"), [])).toMatchObject({ total: 0, found: 0, recall: null, missing: [] });
  });
});
