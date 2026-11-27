// Reglas iniciales de extracción y prioridad. Son una hipótesis que se ajusta
// con documentos reales (PA-11) y un criterio provisional (PA-05).

/** Tipos de documento admitidos por el prefijo del archivo. */
export const DOCUMENT_TYPES = ["MP", "IN", "SR"];

/** Similitud mínima (Jaccard) para considerar que dos textos son la misma recomendación. */
export const SIMILARITY_THRESHOLD = 0.8;

/** Bitácoras IN distintas que vuelven alta a una recomendación. */
export const RECURRENCE_MINIMUM = 2;

/** Encabezado que abre la sección de recomendaciones en un informe MP. */
export const RECOMMENDATIONS_HEADING_PATTERN = /^recomendaci(?:[oó]n|ones)\b/i;

/** Viñeta o numeración al inicio de una línea. */
export const BULLET_PATTERN = /^(?:[-*•]|\d+[.)])\s+/;

/**
 * Etiquetas de las bitácoras IN y SR. Cada patrón consume la etiqueta, los dos
 * puntos y los espacios siguientes. `isPending` marca los pendientes.
 */
export const LOG_LABELS = [
  { pattern: /^acci[oó]n pendiente\s*:\s*/i, isPending: true },
  { pattern: /^pendiente\s*:\s*/i, isPending: true },
  { pattern: /^recomendaci[oó]n\s*:\s*/i, isPending: false },
  { pattern: /^se recomienda\b\s*:?\s*/i, isPending: false },
];

/** Patrones sobre texto normalizado (sin tildes ni mayúsculas). */
export const SUPPORT_PATTERN = /fuera de soporte|fin de soporte|falta de soporte|sin soporte/;
export const CAPACITY_PATTERN = /capacidad|espacio en disco|saturacion/;

/** Criterio de prioridad que muestra el sitio, redactado igual que las reglas. */
export const CRITERION_TEXT =
  "Alta: el producto está fuera de soporte o sin soporte, o la recomendación aparece en dos o más bitácoras de incidente. " +
  "Media: viene de un informe de preventivo, menciona capacidad o es un pendiente de bitácora. " +
  "Baja: los demás casos.";

/** Resultado de cada regla: prioridad, razón y frase de riesgo. */
export const PRIORITY_OUTCOMES = {
  support: {
    priority: "high",
    priorityReason: "Producto fuera de soporte",
    risk: "Si no se actúa, el producto puede quedar sin correcciones del fabricante y sin atención ante una falla.",
  },
  recurrence: {
    priority: "high",
    priorityReason: "Se repite en dos o más bitácoras de incidente",
    risk: "Si no se actúa, el mismo problema puede volver a provocar incidentes.",
  },
  preventiveReport: {
    priority: "medium",
    priorityReason: "Viene de un informe de preventivo",
    risk: "Si no se actúa, el hallazgo del preventivo puede convertirse en una falla.",
  },
  capacity: {
    priority: "medium",
    priorityReason: "Menciona capacidad",
    risk: "Si no se actúa, el equipo puede quedarse sin capacidad y afectar el servicio.",
  },
  pending: {
    priority: "medium",
    priorityReason: "Pendiente de bitácora",
    risk: "Si no se actúa, el pendiente queda sin atender y puede reabrirse como incidente.",
  },
  default: {
    priority: "low",
    priorityReason: "Sin señales de riesgo",
    risk: "Si no se actúa, se pierde una mejora sugerida, sin un riesgo inmediato conocido.",
  },
};
