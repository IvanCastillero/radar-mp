import { getSdlCode } from "api/mocks/radar-mp/mock-store.js";

// Microsoft Clarity (versión 6.1, D-V54 a D-V58). Se carga solo con VITE_CLARITY_ID y desde el código,
// sin fragmento en línea, para no exigir 'unsafe-inline' en la CSP (Content Security Policy).

const CLARITY_ID_PATTERN = /^[a-z0-9]{6,20}$/;
const VISITOR_TAG_PATTERN = /^[a-z0-9-]{1,20}$/;
const NO_TAG = "sin-etiqueta";
const SCRIPT_URL = "https://www.clarity.ms/tag/";
// Atributo que marca el script de Clarity que agregó este módulo.
const SCRIPT_MARK = "data-radar-clarity";
// Límite de Clarity para la clave y para el valor de una etiqueta.
const TAG_MAX_LENGTH = 255;

/**
 * Obtiene el ID del proyecto de Clarity del build.
 * @returns {(string|null)} VITE_CLARITY_ID si cumple el formato; null si falta o no es válido.
 */
export function getClarityId() {
  const id = import.meta.env.VITE_CLARITY_ID;
  return typeof id === "string" && CLARITY_ID_PATTERN.test(id) ? id : null;
}

/**
 * Etiqueta que distingue a cada SDL (D-V57). En modo sdl es el código; si no, sale de `?sdl=`
 * en minúsculas. Es solo una etiqueta: no filtra datos ni identifica a la persona.
 * @returns {string} La etiqueta, o «sin-etiqueta» si falta o no cumple el formato.
 */
export function getVisitorTag() {
  const code = getSdlCode();
  if (code !== null) {
    return code;
  }
  const raw = new URLSearchParams(window.location.search).get("sdl");
  const tag = raw === null ? "" : raw.toLowerCase();
  return VISITOR_TAG_PATTERN.test(tag) ? tag : NO_TAG;
}

// Clarity cuenta como cargado si su script ya está en el documento; así no hay estado propio que reiniciar.
function findClarityScript() {
  return document.querySelector(`script[${SCRIPT_MARK}]`);
}

/**
 * Carga Clarity una sola vez e identifica la sesión con la etiqueta del SDL (D-V55, D-V58).
 * @returns {boolean} true si Clarity quedó cargado en esta llamada o en una anterior; false si no hay ID válido.
 */
export function initClarity() {
  // __CLARITY_AVAILABLE__ lo define vite.config.js: es false en un build sin VITE_CLARITY_ID (build:html),
  // y así el minificador elimina el resto de la función y la dirección de Clarity no queda en el archivo.
  if (!__CLARITY_AVAILABLE__) {
    return false;
  }
  const id = getClarityId();
  if (id === null) {
    return false;
  }
  if (findClarityScript() !== null) {
    return true;
  }
  try {
    // Cola estándar de Clarity: guarda las llamadas hasta que el script termina de cargar.
    window.clarity = window.clarity || function queueClarityCall() {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    const script = document.createElement("script");
    script.async = true;
    script.setAttribute(SCRIPT_MARK, "");
    script.src = `${SCRIPT_URL}${id}`;
    document.head.appendChild(script);
    const tag = getVisitorTag();
    window.clarity("identify", tag, undefined, undefined, tag);
    window.clarity("set", "sdl", tag);
    return true;
  } catch {
    return false;
  }
}

/**
 * Envía un evento a Clarity y, si trae etiqueta, la fija. No hace nada si Clarity no se cargó
 * y nunca lanza: la analítica no debe romper la pantalla (D-V59).
 * @param {string} type Tipo del evento (V3.3).
 * @param {{ key: string, value: string }} [tag] Etiqueta; el valor se recorta a 255 caracteres.
 */
export function sendClarityEvent(type, tag) {
  try {
    if (findClarityScript() === null || typeof window.clarity !== "function") {
      return;
    }
    window.clarity("event", type);
    if (tag && typeof tag.key === "string" && typeof tag.value === "string") {
      window.clarity("set", tag.key.slice(0, TAG_MAX_LENGTH), tag.value.slice(0, TAG_MAX_LENGTH));
    }
  } catch {
    // Una falla de Clarity no se propaga.
  }
}
