import { describe, expect, it } from "vitest";
import { prioritizeRecommendations } from "../prioritize-recommendations.js";

function buildRecommendation(text, sources) {
  return { text, sources: sources.map(([type, reference, isPending = false]) => ({ type, reference, date: null, isPending })) };
}

function prioritizeOne(text, sources) {
  return prioritizeRecommendations([buildRecommendation(text, sources)])[0];
}

describe("prioritizeRecommendations", () => {
  // TC-F1-11
  it("es alta si menciona fuera de soporte", () => {
    const result = prioritizeOne("Migrar el equipo, que está fuera de soporte.", [["SR", "SR-1"]]);
    expect(result.priority).toBe("high");
    expect(result.priorityReason).toBe("Producto fuera de soporte");
  });

  it("es alta con fin o falta de soporte, sin importar tildes ni mayúsculas", () => {
    expect(prioritizeOne("El fabricante anunció el FIN DE SOPORTE", [["SR", "SR-1"]]).priority).toBe("high");
    expect(prioritizeOne("Hay falta de soporte del fabricante", [["SR", "SR-1"]]).priority).toBe("high");
  });

  it("es alta si aparece en dos bitácoras IN distintas", () => {
    const result = prioritizeOne("Reiniciar el servicio", [["IN", "IN-1"], ["IN", "IN-2"]]);
    expect(result.priority).toBe("high");
    expect(result.priorityReason).toBe("Se repite en dos o más bitácoras de incidente");
  });

  it("no es alta si las dos fuentes son un IN y un SR", () => {
    expect(prioritizeOne("Reiniciar el servicio", [["IN", "IN-1"], ["SR", "SR-1"]]).priority).toBe("low");
  });

  it("es media si viene de un MP sin palabras clave", () => {
    expect(prioritizeOne("Cambiar el cable", [["MP", "MP-1"]])).toMatchObject({ priority: "medium", priorityReason: "Viene de un informe de preventivo" });
  });

  it("es media si menciona capacidad o es un pendiente de bitácora", () => {
    expect(prioritizeOne("Ampliar la capacidad del arreglo", [["SR", "SR-1"]])).toMatchObject({ priority: "medium", priorityReason: "Menciona capacidad" });
    expect(prioritizeOne("Validar el respaldo", [["IN", "IN-1", true]])).toMatchObject({ priority: "medium", priorityReason: "Pendiente de bitácora" });
  });

  it("es baja en los demás casos", () => {
    expect(prioritizeOne("Documentar el procedimiento", [["SR", "SR-1"]])).toMatchObject({ priority: "low", priorityReason: "Sin señales de riesgo" });
  });

  it("aplica las reglas en orden: soporte gana sobre MP", () => {
    expect(prioritizeOne("Equipo fuera de soporte", [["MP", "MP-1"]]).priority).toBe("high");
  });

  it("todas llevan un risk que empieza con «Si no se actúa, » y se conservan los demás campos", () => {
    const sources = [["MP", "MP-1"]];
    const input = [buildRecommendation("a", sources), buildRecommendation("b fuera de soporte", sources), buildRecommendation("c capacidad", [["SR", "SR-1"]]), buildRecommendation("d", [["SR", "SR-1"]])];
    const result = prioritizeRecommendations(input);
    for (const recommendation of result) expect(recommendation.risk.startsWith("Si no se actúa, ")).toBe(true);
    expect(result[0].sources).toEqual(input[0].sources);
    expect(input[0].priority).toBeUndefined();
  });
});
