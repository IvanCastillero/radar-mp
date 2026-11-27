import { CAPACITY_PATTERN, PRIORITY_OUTCOMES, RECURRENCE_MINIMUM, SUPPORT_PATTERN } from "./extraction-rules.js";
import { normalizeText } from "./text-similarity.js";

function selectOutcome({ text, sources }) {
  const normalizedText = normalizeText(text);
  const incidentReferences = new Set(sources.filter((source) => source.type === "IN").map((source) => source.reference));

  // El orden importa: la primera regla que aplica decide.
  if (SUPPORT_PATTERN.test(normalizedText)) return PRIORITY_OUTCOMES.support;
  if (incidentReferences.size >= RECURRENCE_MINIMUM) return PRIORITY_OUTCOMES.recurrence;
  if (sources.some((source) => source.type === "MP")) return PRIORITY_OUTCOMES.preventiveReport;
  if (CAPACITY_PATTERN.test(normalizedText)) return PRIORITY_OUTCOMES.capacity;
  if (sources.some((source) => source.isPending)) return PRIORITY_OUTCOMES.pending;
  return PRIORITY_OUTCOMES.default;
}

/**
 * Agrega `priority`, `priorityReason` y `risk` según las reglas de prioridad
 * de `extraction-rules.js`. No modifica la lista recibida.
 * @param {Array<{text: string, sources: object[]}>} recommendations Lista deduplicada.
 * @returns {Array<object>} Las mismas recomendaciones con prioridad, razón y riesgo.
 */
export function prioritizeRecommendations(recommendations) {
  return recommendations.map((recommendation) => {
    const { priority, priorityReason, risk } = selectOutcome(recommendation);
    return { ...recommendation, priority, priorityReason, risk };
  });
}
