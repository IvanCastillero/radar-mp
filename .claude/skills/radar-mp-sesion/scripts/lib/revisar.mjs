// Revisiones comunes de un session.json de Radar MP: datos personales (PA-09), estilo y
// validación con el mismo validador que usa el portal (proto/03-spec.md, sección 3.3).

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCRIPTS_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const PROJECT_ROOT = resolve(SCRIPTS_DIR, "../../../..");
export const PORTAL_VALIDATOR = resolve(PROJECT_ROOT, "prototipo/web/src/api/mocks/radar-mp/validate-dataset.js");
export const PORTAL_FIXTURE = resolve(PROJECT_ROOT, "prototipo/web/src/api/mocks/radar-mp/fixtures/session.json");

// Bloquean la entrega: datos personales o que no se pueden mostrar.
const BLOCKING_PATTERNS = [
  { rule: "correo electrónico", pattern: /[\w.+-]+@[\w-]+(\.[\w-]+)+/ },
  // Las versiones de producto (9.0.5.22, 11.5.9.0) también tienen cuatro números. Una IP se reconoce
  // por un prefijo de red típico o por tener algún octeto de 100 o más.
  {
    rule: "dirección IP",
    test: (value) => (value.match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) || []).some((match) => {
      const octets = match.split(".").map(Number);
      return [10, 172, 192, 198, 203].includes(octets[0]) || octets.some((octet) => octet >= 100);
    }),
  },
  { rule: "teléfono", pattern: /(\+\d{1,3}[\s-]?)?\b\d{3,4}[\s-]\d{4}\b/ },
  { rule: "tratamiento seguido de nombre (Sr., Sra., Ing., Lic., Dr.)", pattern: /\b(Sr|Sra|Srta|Ing|Lic|Dr|Dra)\.?\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/ },
  { rule: "usuario de dominio", pattern: /\b[\w-]+\\[\w.-]+\b/ },
  { rule: "emoji", pattern: /\p{Extended_Pictographic}/u },
];

// Avisan, pero no bloquean: hay que revisarlos a mano.
const WARNING_PATTERNS = [
  { rule: "parece nombre de equipo (hostname)", pattern: /\b[A-Z]{2,}[A-Z-]*\d{2,}[A-Z0-9-]*\b/ },
  { rule: "número de ticket o referencia en el texto (va en sources)", pattern: /\b(IN|SR|MP)-[A-Z0-9-]*\d{3,}/ },
  // Solo el singular: «aplicaciones» no lleva tilde, «aplicación» sí.
  { rule: "palabra terminada en «cion» sin tilde", pattern: /\b\w+cion\b/i },
];

const CHECKED_FIELDS = ["text", "risk", "priorityReason"];

// Países de la versión 5.5 del portal (proto/03-spec.md, sección 13.2): código ISO 3166-1 alfa-2.
// Si la lista cambia (PA-V03), cambia también en radar-mp-propuestas/scripts/inventariar.mjs.
export const COUNTRY_CODES = ["CR", "DO", "GT", "HN", "NI", "PA", "SV"];

/**
 * Revisa que cada cliente traiga un país de la lista. Es obligatorio en lo que producen los skills.
 * @param {object} dataset Conjunto con la forma de la sección 3.2.
 * @returns {string[]} Errores, uno por cliente sin país o con un valor fuera de la lista.
 */
export function reviewCountries(dataset) {
  return (dataset.clients || [])
    .map((client, index) => {
      if (client.country === undefined || client.country === null) {
        return `clients[${index}].country: falta el país del cliente`;
      }
      return COUNTRY_CODES.includes(client.country)
        ? null
        : `clients[${index}].country: debe ser un código de la lista (${COUNTRY_CODES.join(", ")}); si el país no está, avisar (PA-V03)`;
    })
    .filter(Boolean);
}

/**
 * Lee una lista de nombres, uno por línea, para buscarlos en las propuestas.
 * @param {string|undefined} path Archivo de texto; las líneas vacías y las que empiezan con # se ignoran.
 * @returns {string[]} Nombres de al menos 3 caracteres.
 */
export function readNames(path) {
  if (!path) {
    return [];
  }
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 3 && !line.startsWith("#"));
}

const normalize = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Busca datos personales y problemas de estilo en las propuestas.
 * No devuelve el valor encontrado, solo la ruta y la regla, para no repetir el dato en pantalla.
 * @param {object} dataset Conjunto con la forma de la sección 3.2.
 * @param {string[]} names Nombres de personas que no deben aparecer.
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function reviewText(dataset, names = []) {
  const errors = [];
  const warnings = [];
  const normalizedNames = names.map(normalize);
  (dataset.recommendations || []).forEach((item, index) => {
    const fields = CHECKED_FIELDS.map((field) => [`recommendations[${index}].${field}`, item[field]]);
    (item.sources || []).forEach((source, sourceIndex) => {
      fields.push([`recommendations[${index}].sources[${sourceIndex}].reference`, source.reference]);
    });
    fields
      .filter(([, value]) => typeof value === "string")
      .forEach(([path, value]) => {
        BLOCKING_PATTERNS.filter(({ pattern, test }) => (test ? test(value) : pattern.test(value)))
          .forEach(({ rule }) => errors.push(`${path}: ${rule}`));
        const normalizedValue = normalize(value);
        if (normalizedNames.some((name) => normalizedValue.includes(name))) {
          errors.push(`${path}: contiene un nombre de la lista de nombres`);
        }
        if (!path.endsWith(".reference")) {
          WARNING_PATTERNS.filter(({ pattern }) => pattern.test(value)).forEach(({ rule }) => warnings.push(`${path}: ${rule}`));
        }
      });
  });
  return { errors, warnings };
}

/**
 * Valida con validate-dataset.js del portal.
 * @param {object} dataset Conjunto a validar.
 * @param {string} validatorPath Ruta del validador.
 * @param {object} [options] Opciones del validador, por ejemplo { requireFictitious: true, requireCountry: true }.
 * @returns {Promise<string|null>} El detalle del error, o null si cumple.
 */
export async function validateWithPortal(dataset, validatorPath = PORTAL_VALIDATOR, options = {}) {
  if (!existsSync(validatorPath)) {
    throw new Error(`No existe el validador del portal en ${validatorPath}`);
  }
  const { validateDataset } = await import(pathToFileURL(validatorPath).href);
  try {
    validateDataset(dataset, options);
    return null;
  } catch (error) {
    return error.details || error.message;
  }
}

/**
 * Corre todas las revisiones e imprime el resultado.
 * @returns {Promise<boolean>} true si el conjunto se puede entregar.
 */
export async function runChecks(dataset, { names = [], validatorPath, validatorOptions = {} } = {}) {
  const { errors: textErrors, warnings } = reviewText(dataset, names);
  const errors = [...textErrors, ...reviewCountries(dataset)];
  warnings.forEach((warning) => console.error(`AVISO: ${warning}`));
  errors.forEach((error) => console.error(`ERROR: ${error}`));
  // requireCountry: versión 5.5. Un validador anterior ignora la opción; reviewCountries cubre ese caso.
  const options = { requireCountry: true, ...validatorOptions };
  const validationError = await validateWithPortal(dataset, validatorPath || PORTAL_VALIDATOR, options);
  if (validationError) {
    console.error(`ERROR de formato (validate-dataset.js): ${validationError}`);
  } else {
    console.error("Formato: cumple validate-dataset.js del portal.");
  }
  return errors.length === 0 && !validationError;
}

/** Resumen por cliente: total, por prioridad y nuevas. */
export function summarize(dataset) {
  return dataset.clients.map((client) => {
    const items = dataset.recommendations.filter((item) => item.clientId === client.id);
    const count = (predicate) => items.filter(predicate).length;
    return {
      cliente: client.id,
      propuestas: items.length,
      alta: count((item) => item.priority === "high"),
      media: count((item) => item.priority === "medium"),
      baja: count((item) => item.priority === "low"),
      nuevas: count((item) => item.isNew),
      ultimaBusqueda: client.lastSearchAt,
    };
  });
}
