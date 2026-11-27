import { BULLET_PATTERN, LOG_LABELS, RECOMMENDATIONS_HEADING_PATTERN } from "./extraction-rules.js";

function normalizeSpaces(text) {
  return text.replace(/\s+/g, " ").trim();
}

// Encabezado: línea sin viñeta, en mayúsculas o terminada en dos puntos.
function isHeading(line) {
  if (BULLET_PATTERN.test(line)) return false;
  const hasLetters = line.toLowerCase() !== line.toUpperCase();
  return line.endsWith(":") || (hasLetters && line === line.toUpperCase());
}

function extractFromPreventiveReport(lines) {
  const found = [];
  let isInsideSection = false;
  for (const line of lines) {
    if (line === "") continue;
    if (isHeading(line)) {
      // El siguiente encabezado cierra la sección; si es otro de recomendaciones, la reabre.
      isInsideSection = RECOMMENDATIONS_HEADING_PATTERN.test(line);
      continue;
    }
    if (isInsideSection) found.push({ text: line.replace(BULLET_PATTERN, ""), isPending: false });
  }
  return found;
}

function extractFromLog(lines) {
  const found = [];
  for (const line of lines) {
    const label = LOG_LABELS.find(({ pattern }) => pattern.test(line));
    if (label) found.push({ text: line.replace(label.pattern, ""), isPending: label.isPending });
  }
  return found;
}

/**
 * Extrae las recomendaciones de un documento según las reglas de
 * `extraction-rules.js`. `source.isPending` es una marca interna (pendiente de
 * bitácora) que usa la priorización y que `buildDataset` no publica.
 * @param {{type: string, reference: string, date: (string|null), text: string, status?: string}} document Documento leído.
 * @returns {Array<{text: string, source: {type: string, reference: string, date: (string|null), isPending: boolean}}>}
 */
export function extractRecommendations(document) {
  if (document.status === "unreadable") return [];

  const lines = document.text.split(/\r?\n/).map((line) => line.trim());
  const found = document.type === "MP" ? extractFromPreventiveReport(lines) : extractFromLog(lines);
  return found
    .map(({ text, isPending }) => ({
      text: normalizeSpaces(text),
      source: { type: document.type, reference: document.reference, date: document.date, isPending },
    }))
    .filter((recommendation) => recommendation.text !== "");
}
