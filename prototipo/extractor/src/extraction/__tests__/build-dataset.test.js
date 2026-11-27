import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { buildDataset } from "../build-dataset.js";
import { readDocuments } from "../read-documents.js";

const SAMPLE_DIR = fileURLToPath(new URL("../../../test-fixtures/sample", import.meta.url));

function buildSampleDataset() {
  return buildDataset(readDocuments(SAMPLE_DIR));
}

describe("buildDataset", () => {
  // TC-F1-01
  it("produce la forma de la sección 3.2", () => {
    const dataset = buildSampleDataset();
    expect(Number.isNaN(Date.parse(dataset.generatedAt))).toBe(false);
    expect(dataset.criterion).toMatch(/Alta:.*Media:.*Baja:/);
    expect(dataset.clients.map((client) => client.id)).toEqual(["c1", "c2"]);
    expect(dataset.clients[0]).toMatchObject({ name: "Cliente Alfa", segment: "Value" });
    expect(dataset.documents.map((document) => document.id)).toEqual(["d1", "d2", "d3", "d4", "d5", "d6", "d7"]);
    expect(dataset.recommendations.map((recommendation) => recommendation.id)).toEqual(["r01", "r02", "r03", "r04", "r05", "r06", "r07", "r08"]);
    for (const recommendation of dataset.recommendations) {
      expect(typeof recommendation.text).toBe("string");
      expect(recommendation.text.length).toBeGreaterThan(0);
      expect(["c1", "c2"]).toContain(recommendation.clientId);
      expect(["high", "medium", "low"]).toContain(recommendation.priority);
      expect(recommendation.priorityReason).toBeTruthy();
      expect(recommendation.sources.length).toBeGreaterThan(0);
      for (const source of recommendation.sources) {
        expect(Object.keys(source).sort()).toEqual(["date", "reference", "type"]);
        expect(source.type).toBeTruthy();
        expect(source.reference).toBeTruthy();
      }
    }
    expect(Object.keys(dataset.documents[0]).sort()).toEqual(["clientId", "date", "id", "recommendationCount", "reference", "status", "type"]);
  });

  // TC-F1-02
  it("deja la fecha del documento en las fuentes, o null", () => {
    const { recommendations } = buildSampleDataset();
    const withDate = recommendations.find((recommendation) => recommendation.text.includes("sistema operativo"));
    const withoutDate = recommendations.find((recommendation) => recommendation.text.includes("documentar el procedimiento"));
    expect(withDate.sources[0].date).toBe("2026-09-15");
    expect(withoutDate.sources[0].date).toBeNull();
  });

  // TC-F1-08
  it("asigna el estado de cada documento y cuenta menciones por documento", () => {
    const { documents } = buildSampleDataset();
    const byReference = Object.fromEntries(documents.map((document) => [document.reference, document]));
    expect(byReference["SR-000877"]).toMatchObject({ status: "noRecommendations", recommendationCount: 0 });
    expect(byReference["SR-000901"]).toMatchObject({ status: "unreadable", recommendationCount: 0 });
    expect(byReference["MP-A-2026-09"]).toMatchObject({ status: "processed", recommendationCount: 3, clientId: "c1" });
  });

  // TC-F1-06
  it("deduplica dentro del cliente y conserva todas las fuentes", () => {
    const { recommendations } = buildSampleDataset();
    const backups = recommendations.filter((recommendation) => recommendation.clientId === "c1" && recommendation.text.includes("respaldos"));
    expect(backups).toHaveLength(1);
    expect(backups[0].sources.map((source) => source.reference)).toEqual(["IN-000412", "MP-A-2026-09"]);
  });

  // TC-F1-07
  it("no fusiona el mismo texto de dos clientes", () => {
    const { recommendations } = buildSampleDataset();
    const backups = recommendations.filter((recommendation) => recommendation.text.includes("respaldos"));
    expect(backups.map((recommendation) => recommendation.clientId).sort()).toEqual(["c1", "c2"]);
  });

  // TC-F1-11
  it("aplica las reglas de prioridad a la muestra", () => {
    const { recommendations } = buildSampleDataset();
    const priorityOf = (fragment) => recommendations.find((recommendation) => recommendation.text.includes(fragment)).priority;
    expect(priorityOf("fuera de soporte")).toBe("high");
    expect(priorityOf("reiniciar el servicio de impresión")).toBe("high");
    expect(priorityOf("firmware")).toBe("medium");
    expect(priorityOf("documentar el procedimiento")).toBe("low");
    for (const recommendation of recommendations) expect(recommendation.risk.startsWith("Si no se actúa, ")).toBe(true);
  });

  it("no incluye marcas internas en las fuentes", () => {
    const { recommendations } = buildSampleDataset();
    expect(JSON.stringify(recommendations)).not.toContain("isPending");
  });
});
