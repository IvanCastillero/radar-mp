import { SIMILARITY_THRESHOLD } from "./extraction-rules.js";
import { calculateSimilarity } from "./text-similarity.js";

/**
 * Mide qué parte de la lista de referencia encontró el extractor. El divisor
 * es la referencia, no la salida. Una referencia cuenta como encontrada si
 * alguna recomendación del mismo cliente tiene similitud de 0.8 o más.
 * @param {{clients: Array<{id: string, code: string}>, recommendations: Array<{clientId: string, text: string}>}} dataset Salida de `buildDataset`.
 * @param {Array<{clientCode: string, text: string}>} reference Lista de referencia.
 * @returns {{total: number, found: number, recall: (number|null), missing: Array<{clientCode: string, text: string}>,
 *   byClient: Array<{clientCode: string, total: number, found: number, missingCount: number}>}}
 *   `recall` va de 0 a 1 y es `null` si la referencia está vacía.
 */
export function evaluateRecall(dataset, reference) {
  const clientIdByCode = new Map(dataset.clients.map((client) => [client.code, client.id]));
  const missing = [];
  const countsByClient = new Map();

  for (const entry of reference) {
    const clientId = clientIdByCode.get(entry.clientCode);
    const isFound = dataset.recommendations.some(
      (recommendation) => recommendation.clientId === clientId && calculateSimilarity(recommendation.text, entry.text) >= SIMILARITY_THRESHOLD,
    );
    if (!isFound) missing.push({ clientCode: entry.clientCode, text: entry.text });

    const counts = countsByClient.get(entry.clientCode) ?? { clientCode: entry.clientCode, total: 0, found: 0, missingCount: 0 };
    counts.total += 1;
    if (isFound) counts.found += 1;
    else counts.missingCount += 1;
    countsByClient.set(entry.clientCode, counts);
  }

  const total = reference.length;
  const found = total - missing.length;
  return { total, found, recall: total === 0 ? null : found / total, missing, byClient: [...countsByClient.values()] };
}
