import { CRITERION_TEXT } from "./extraction-rules.js";
import { deduplicateRecommendations } from "./deduplicate-recommendations.js";
import { extractRecommendations } from "./extract-recommendations.js";
import { prioritizeRecommendations } from "./prioritize-recommendations.js";

function resolveStatus(document, mentionCount) {
  if (document.status === "unreadable") return "unreadable";
  return mentionCount === 0 ? "noRecommendations" : "processed";
}

/**
 * Construye el conjunto de datos que lee el sitio (sección 3.2 de la
 * especificación). Cada cliente se deduplica y prioriza por separado. Agrega
 * `code` a cada cliente (campo extra) para que `evaluateRecall` pueda
 * relacionar la lista de referencia con el cliente.
 * @param {{clients: Array<{code: string, name: string, segment: string}>, documents: object[]}} readResult Salida de `readDocuments`.
 * @returns {object} Conjunto de datos con clients, documents y recommendations.
 */
export function buildDataset({ clients, documents }) {
  const dataset = {
    generatedAt: new Date().toISOString(),
    criterion: CRITERION_TEXT,
    clients: [],
    documents: [],
    recommendations: [],
  };
  let documentNumber = 0;
  let recommendationNumber = 0;

  clients.forEach((client, clientIndex) => {
    const clientId = `c${clientIndex + 1}`;
    dataset.clients.push({ id: clientId, code: client.code, name: client.name, segment: client.segment });

    const mentions = [];
    for (const document of documents.filter((candidate) => candidate.clientCode === client.code)) {
      const extracted = extractRecommendations(document);
      mentions.push(...extracted);
      documentNumber += 1;
      dataset.documents.push({
        id: `d${documentNumber}`,
        clientId,
        type: document.type,
        reference: document.reference,
        date: document.date,
        recommendationCount: extracted.length,
        status: resolveStatus(document, extracted.length),
      });
    }

    for (const recommendation of prioritizeRecommendations(deduplicateRecommendations(mentions))) {
      recommendationNumber += 1;
      dataset.recommendations.push({
        id: `r${String(recommendationNumber).padStart(2, "0")}`,
        clientId,
        priority: recommendation.priority,
        priorityReason: recommendation.priorityReason,
        text: recommendation.text,
        risk: recommendation.risk,
        // isPending es una marca interna; no se publica.
        sources: recommendation.sources.map(({ type, reference, date }) => ({ type, reference, date })),
      });
    }
  });
  return dataset;
}
