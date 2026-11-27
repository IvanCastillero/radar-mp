import { SIMILARITY_THRESHOLD } from "./extraction-rules.js";
import { calculateSimilarity } from "./text-similarity.js";

/**
 * Agrupa las recomendaciones de UN cliente que son la misma (similitud de 0.8
 * o más). Se llama una vez por cliente: nunca fusiona entre clientes. El texto
 * del grupo es el de su primera aparición.
 * @param {Array<{text: string, source: object}>} recommendations Recomendaciones de un cliente.
 * @returns {Array<{text: string, sources: object[]}>} Una entrada por recomendación, con todas sus fuentes.
 */
export function deduplicateRecommendations(recommendations) {
  const groups = [];
  for (const { text, source } of recommendations) {
    const group = groups.find((candidate) => calculateSimilarity(candidate.text, text) >= SIMILARITY_THRESHOLD);
    if (!group) {
      groups.push({ text, sources: [{ ...source }] });
      continue;
    }
    // Un mismo documento que repite la línea cuenta como una sola fuente.
    const sameSource = group.sources.find((existing) => existing.type === source.type && existing.reference === source.reference);
    if (sameSource) sameSource.isPending = sameSource.isPending || source.isPending;
    else group.sources.push({ ...source });
  }
  return groups;
}
