import moment from "moment";

/** Claves de pestaña, usadas en el parámetro ?tab= de la URL. */
export const TAB_KEYS = {
  CLIENTS: "clientes",
  PROPOSALS: "propuestas",
  SUMMARY: "resumen",
};

/** Claves de la versión 3 que abren otra pestaña, para no romper enlaces ya compartidos (CA-12). */
export const TAB_ALIASES = {
  costo: TAB_KEYS.PROPOSALS,
};

/** Unidad de cada supuesto, para la tabla de supuestos y los textos (CA-C24). */
export const ASSUMPTION_UNITS = {
  probability: "%",
  downtimeHours: "h",
  hourlyCost: "USD/h",
  otherCosts: "USD",
  offHoursHours: "h",
  offHoursRate: "USD/h",
  actionHours: "h",
  actionRate: "USD/h",
  equipmentCost: "USD",
};

/** Estados de la vista raíz y de cada pestaña. */
export const STATUS = {
  LOADING: "LOADING",
  READY: "READY",
  DENIED: "DENIED",
  INVALID_LINK: "INVALID_LINK",
  ERROR: "ERROR",
};

/** Prioridades: etiqueta y modificador de clase de PriorityTag. */
export const PRIORITIES = {
  high: { label: "Alta", cssModifier: "high" },
  medium: { label: "Media", cssModifier: "medium" },
  low: { label: "Baja", cssModifier: "low" },
};

/** Opciones de clasificación del SDL (la HU02 las usa en ClassificationSelect). */
export const CLASSIFICATIONS = {
  pending: "Sin clasificar",
  toClient: "Llevar al cliente",
  toSales: "Llevar a comercial",
  incorrect: "Incorrecta",
  noValue: "Sin valor",
};

export const TAB_TITLES = {
  [TAB_KEYS.CLIENTS]: "Mis clientes",
  [TAB_KEYS.PROPOSALS]: "Propuestas y costo",
  [TAB_KEYS.SUMMARY]: "Resumen de la sesión",
};

/** Textos de interfaz (proto/02-diseno.md, sección 5). */
export const TEXTS = {
  moduleTitle: "Radar de mantenimiento preventivo",
  moduleCaption: "Propuestas de mantenimientos preventivos y bitácoras",
  sampleDataBadge: "Prototipo",
  fictitiousBanner: "Todos los datos de este sitio son ficticios, generados para probar el prototipo. "
    + "No corresponden a clientes, personas ni contratos reales.",
  desktopRecommended: "Este prototipo está pensado para usarse en computadora.",
  loading: "Cargando información...",
  loadError: "No se pudo cargar la información. Intente de nuevo en unos minutos.",
  retry: "Reintentar",
  noAccessTitle: "No tiene acceso a este módulo",
  noAccessDescription: "Este módulo está disponible solo para el rol SDL. Si necesita acceso, solicítelo a su líder.",
  clients: {
    title: "Mis clientes",
    subtitle: "Clientes con mantenimiento preventivo asignados a usted.",
    columns: {
      name: "Cliente",
      segment: "Segmento",
      recommendationCount: "Propuestas",
      highPriorityCount: "Prioridad alta",
      newCount: "Nuevas",
      pendingCount: "Sin clasificar",
      lastSearchAt: "Última búsqueda",
      action: "Acción",
    },
    viewProposals: "Ver propuestas",
    empty: "Todavía no hay clientes con propuestas.",
  },
  proposals: {
    title: (clientName) => `Propuestas para ${clientName}`,
    subtitle: "Ordenadas por prioridad. En cada una, diga qué haría y si el costo le parece creíble.",
    clientLabel: "Cliente",
    criterionLink: "Ver el criterio de prioridad",
    columns: {
      proposal: "Propuesta",
      noAction: "Si no se actúa",
      action: "Si se actúa",
      balance: "Balance",
      evaluation: "Tu evaluación",
    },
    position: (position) => `#${position}`,
    newTag: "Nueva",
    sources: (list) => `Fuentes: ${list}`,
    questions: {
      classification: "¿Qué harías?",
      costRating: "¿El costo es creíble?",
    },
    total: (total) => `Total: ${total}`,
    empty: "Este cliente no tiene propuestas por ahora.",
    emptyHigh: "Este cliente no tiene propuestas de prioridad alta.",
  },
  search: {
    button: "Buscar propuestas",
    searching: "Buscando propuestas...",
    lastSearch: (date) => `Última búsqueda: ${date}`,
    noSearches: "Sin búsquedas",
    simulated: "Simulado en el prototipo",
    done: (count, clientName) => `Búsqueda terminada: ${count} ${pluralize(count, "propuesta nueva", "propuestas nuevas")} para ${clientName}.`,
    doneDescription: "En el prototipo la búsqueda es simulada: las propuestas ya están cargadas. "
      + "En la versión final, esto analizaría los informes y bitácoras más recientes del cliente.",
    error: "No se pudo completar la búsqueda. Intente de nuevo.",
    revealedDescription: "Salieron de los informes y bitácoras posteriores a la búsqueda anterior. "
      + "Aparecen en la lista con la etiqueta «Nueva».",
  },
  classification: {
    saved: "Clasificación guardada.",
    saveError: "No se pudo guardar la clasificación. Intente de nuevo.",
    modalTitle: (label) => `Marcar como «${label.toLowerCase()}»`,
    reasonLabel: "Motivo",
    reasonHelp: "Por ejemplo: ya se ejecutó, no aplica a este cliente, la propuesta no tiene sustento. No escriba nombres de clientes ni de personas.",
    reasonInvalid: "Escriba un motivo de al menos 5 caracteres.",
    reasonTooLong: "El motivo no puede superar 300 caracteres.",
    cancel: "Cancelar",
    save: "Guardar",
  },
  summary: {
    title: "Resumen de la sesión",
    subtitle: "Señales de ASM-01 a partir de sus clasificaciones. Se exporta al cerrar la sesión de prueba.",
    // D-V26: con backend las respuestas se guardan solas y no hay nada que exportar.
    subtitleSaved: "Señales de ASM-01 a partir de sus clasificaciones. Sus respuestas se guardan solas.",
    columns: {
      clientName: "Cliente",
      classified: "Clasificadas",
      correct: "Correctas",
      toClient: "Llevar al cliente",
      toSales: "Llevar a comercial",
    },
    note: "Correctas = clasificadas que no se marcaron como «Incorrecta».",
    export: "Exportar resumen",
    exportError: "No se pudo exportar el resumen. Intente de nuevo.",
    noData: "Sin datos",
    empty: "Todavía no ha clasificado ninguna propuesta.",
  },
  cost: {
    notice: "Cifras de ejemplo, todavía no validadas.",
    viewTable: "Ver la tabla de supuestos",
    highOnly: "Solo prioridad alta",
    hourlyCost: (range) => `Costo por hora de caída del cliente: ${range}`,
    hourlyCostMissing: "Falta el costo por hora del cliente: se muestra solo el costo para GBM.",
    gbmLine: (amount) => `Para GBM: ${amount} en horas extra`,
    clientCostMissing: "Falta el costo por hora del cliente",
    category: (label) => `Categoría: ${label} · provisional`,
    noCategory: "Sin categoría: no se puede calcular.",
    notApplicable: "No aplica: es una mejora",
    adjustedRow: "Ajustada",
    adjust: "Ajustar supuestos",
    balances: {
      noActionHigher: (ratio) => (ratio ? `No actuar cuesta ≈${ratio} veces más` : "No actuar cuesta más"),
      similar: "Parecido",
      actionHigher: "Actuar cuesta más",
      clientCostMissing: "Falta el costo por hora del cliente",
    },
    balanceTooltip: (clientAmount, actionAmount, ratio) => [
      `Compara el costo para el cliente si no se actúa (${clientAmount}) con el costo de actuar (${actionAmount})`,
      ratio ? `: ${ratio} veces.` : ".",
      " Cada valor usa el punto medio de cada supuesto. Las horas extra de GBM no entran en el balance.",
    ].join(""),
    balanceTooltipMissing: "Sin el costo por hora del cliente no se puede comparar. Complételo en «Ajustar supuestos».",
    offHoursHelp: "Horas que el equipo de GBM trabajaría fuera de horario para atender la falla si ocurre. Es un costo que absorbe GBM y afecta su margen.",
    table: {
      title: "Tabla de supuestos",
      text: "Valores por categoría de la propuesta (mínimo – máximo). Provisionales, con datos de ejemplo.",
      globals: (offHours, action) => `Tarifa de horas extra de GBM: ${offHours}. Tarifa de ejecución: ${action}. Horizonte de 12 meses.`,
      columns: {
        label: "Categoría",
        probability: "Probabilidad en 12 meses",
        downtimeHours: "Horas de caída",
        otherCosts: "Otros costos directos",
        offHoursHours: "Horas extra de GBM",
        actionHours: "Horas para actuar",
        equipmentCost: "Equipo o licencia",
      },
      close: "Cerrar",
    },
    drawer: {
      title: "Ajustar supuestos",
      result: { noAction: "Si no se actúa", action: "Si se actúa", balance: "Balance" },
      columns: { assumption: "Supuesto", min: "Mínimo", max: "Máximo" },
      fields: {
        probability: "Probabilidad en 12 meses (%)",
        downtimeHours: "Horas de caída (h)",
        hourlyCost: "Costo por hora de caída del cliente (USD/h)",
        otherCosts: "Otros costos directos (USD)",
        offHoursHours: "Horas extra de GBM (noches y fines de semana) (h)",
        offHoursRate: "Tarifa de horas extra de GBM (USD/h)",
        actionHours: "Horas para actuar (h)",
        actionRate: "Tarifa de ejecución (USD/h)",
        equipmentCost: "Equipo o licencia (USD)",
      },
      adjustedField: "Ajustado",
      reset: "Restablecer valores de la tabla",
      close: "Cerrar",
      note: "Los ajustes valen solo para esta propuesta y solo durante la sesión. Se incluyen en el resumen exportado.",
      saveError: "No se pudieron guardar los ajustes. Intente de nuevo.",
    },
    ratings: {
      pending: "Sin calificar",
      credibleWouldUse: "Creíble y lo usaría",
      credibleWouldNotUse: "Creíble, pero no lo usaría",
      notCredible: "No creíble",
    },
    rating: {
      modalTitle: (label) => `Marcar como «${label}»`,
      reasonLabel: "¿Qué no le convence del costo?",
      reasonHelp: "Por ejemplo: la probabilidad es muy alta, el cliente no pagaría eso por hora, falta un costo. No escriba nombres de clientes ni de personas.",
      reasonInvalid: "Escriba un motivo de al menos 10 caracteres.",
      reasonTooLong: "El motivo no puede superar 300 caracteres.",
      cancel: "Cancelar",
      save: "Guardar",
      saved: "Calificación guardada.",
      saveError: "No se pudo guardar la calificación. Intente de nuevo.",
    },
    summary: {
      title: "Calculadora del costo de no actuar",
      subtitle: "Señal de ASM-02: porcentaje de propuestas de prioridad alta calificadas «Creíble y lo usaría». Se confirma con 60% o más.",
      columns: {
        clientName: "Cliente",
        highRated: "Altas calificadas",
        credibleWouldUse: "Creíble y lo usaría",
        credibleWouldNotUse: "Creíble, pero no lo usaría",
        notCredible: "No creíble",
        adjusted: "Propuestas ajustadas",
      },
      totalRow: "Total",
      highRated: (rated, total) => `${rated} de ${total}`,
      credibleWouldUse: (count, percentage) => `${count} (${percentage}%)`,
      noData: "Sin datos",
      empty: "Todavía no ha calificado ninguna propuesta.",
      export: "Exportar calificaciones del costo",
      exportError: "No se pudo exportar el resumen. Intente de nuevo.",
    },
  },
};

/**
 * Texto de error para mostrar: el apiMessage del service o el texto propio.
 * Nunca error.message, que trae el prefijo técnico.
 * @param {{ apiMessage?: string }} [error]
 * @returns {string}
 */
export function getErrorMessage(error) {
  return (error && error.apiMessage) || TEXTS.loadError;
}

/** Clasificaciones que exigen un motivo. */
export const REASON_REQUIRED = ["incorrect", "noValue"];

/** Límites del motivo (la API vuelve a validarlos). */
export const REASON_MIN = 5;
export const REASON_MAX = 300;

/**
 * Texto de error al guardar: el apiMessage del service o el texto propio.
 * @param {{ apiMessage?: string }} [error]
 * @returns {string}
 */
export function getSaveErrorMessage(error) {
  return (error && error.apiMessage) || TEXTS.classification.saveError;
}

/**
 * Arma la cadena de búsqueda de la URL del módulo.
 * @param {string} tab Una de TAB_KEYS.
 * @param {string} [clientId] Cliente de la pestaña «Propuestas y costo».
 * @param {string} [recommendationId] Propuesta con el panel de ajuste abierto.
 * @param {string|null} [sdl] Código del SDL del enlace; se conserva al final para no perderlo (CA-V05).
 * @returns {string} Por ejemplo "?tab=propuestas&client=c1&sdl=T4K2Q8M1ZP".
 */
export function buildSearch(tab, clientId, recommendationId, sdl) {
  const params = new URLSearchParams({ tab });
  if (clientId) {
    params.set("client", clientId);
  }
  if (recommendationId) {
    params.set("rec", recommendationId);
  }
  if (sdl) {
    params.set("sdl", sdl);
  }
  return `?${params.toString()}`;
}

/**
 * Lee el código del SDL de la cadena de búsqueda de la URL.
 * @param {string} search Por ejemplo "?tab=clientes&sdl=T4K2Q8M1ZP".
 * @returns {string|null} El valor de `sdl`, o null si falta. El service valida su formato.
 */
export function getSdlParam(search) {
  return new URLSearchParams(search).get("sdl");
}

/**
 * Elige el singular o el plural según el conteo: solo el 1 va en singular.
 * @param {number} count
 * @param {string} singular Por ejemplo "propuesta".
 * @param {string} plural Por ejemplo "propuestas".
 * @returns {string}
 */
export function pluralize(count, singular, plural) {
  return count === 1 ? singular : plural;
}

/**
 * Fecha aaaa-mm-dd de una fecha ISO 8601 en la zona horaria del navegador.
 * @param {string|null} [isoDate]
 * @returns {string} La fecha, o «Sin búsquedas» si no hay.
 */
export function formatSearchDate(isoDate) {
  // moment formatea en hora local; recortar el ISO (UTC) cambiaría el día para quien está en otra zona.
  return isoDate ? moment(isoDate).format("YYYY-MM-DD") : TEXTS.search.noSearches;
}

/**
 * Nombre de una fuente o documento como lo ve el SDL: los informes de
 * preventivo llevan el prefijo «Informe».
 * @param {{ type: string, reference: string }} source
 * @returns {string}
 */
export function formatSource({ type, reference }) {
  return type === "MP" ? `Informe ${reference}` : reference;
}
