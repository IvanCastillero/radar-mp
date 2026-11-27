/**
 * Normaliza un texto para compararlo: sin tildes, en minúsculas, sin signos
 * y con los espacios colapsados.
 * @param {string} text Texto original.
 * @returns {string} Texto normalizado.
 * @example normalizeText("¡Revisar la POLÍTICA!") // "revisar la politica"
 */
export function normalizeText(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Calcula la similitud de Jaccard entre dos textos, sobre sus palabras
 * únicas normalizadas.
 * @param {string} firstText Primer texto.
 * @param {string} secondText Segundo texto.
 * @returns {number} Valor entre 0 y 1; 0 si alguno no tiene palabras.
 */
export function calculateSimilarity(firstText, secondText) {
  const firstWords = new Set(normalizeText(firstText).split(" ").filter(Boolean));
  const secondWords = new Set(normalizeText(secondText).split(" ").filter(Boolean));
  if (firstWords.size === 0 || secondWords.size === 0) return 0;

  let sharedCount = 0;
  for (const word of firstWords) {
    if (secondWords.has(word)) sharedCount += 1;
  }
  return sharedCount / (firstWords.size + secondWords.size - sharedCount);
}
