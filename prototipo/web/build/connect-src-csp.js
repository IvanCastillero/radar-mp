// Plugin del build (D-V32): agrega a index.html una política CSP (Content Security Policy) que limita
// connect-src al origen exacto de la API. El navegador la aplica junto con la cabecera de CloudFront,
// que conserva el comodín regional: queda la URL exacta. Con el ID de Clarity (D-V62) agrega también
// los dominios que Clarity documenta para connect-src.

// Dominios de Clarity para connect-src, según su documentación de CSP.
const CLARITY_CONNECT_SRC = "https://*.clarity.ms https://c.bing.com";

/**
 * Obtiene el origen de una URL https válida.
 * @param {string} apiUrl Valor de VITE_RADAR_API_URL.
 * @returns {string} El origen, sin ruta ni barra final.
 * @throws {Error} Si no es una URL https válida.
 */
function getHttpsOrigin(apiUrl) {
  let parsed;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error("VITE_RADAR_API_URL no es una URL válida.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("VITE_RADAR_API_URL debe ser una URL https://.");
  }
  return parsed.origin;
}

/**
 * Crea el plugin de Vite. Sin URL no cambia el HTML; con una URL que no es https, el build falla.
 * @param {{ apiUrl?: string, clarityId?: string }} [options] `apiUrl` es el valor de VITE_RADAR_API_URL;
 *   `clarityId`, el de VITE_CLARITY_ID: si existe, agrega los dominios de Clarity a connect-src.
 * @returns {object} Plugin de Vite que solo actúa en el build.
 */
export function connectSrcCspPlugin({ apiUrl, clarityId } = {}) {
  return {
    name: "radar-mp-connect-src-csp",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        if (!apiUrl) {
          return html;
        }
        const origin = getHttpsOrigin(apiUrl);
        const sources = ["'self'", origin, ...(clarityId ? [CLARITY_CONNECT_SRC] : [])].join(" ");
        const meta = `<meta http-equiv="Content-Security-Policy" content="connect-src ${sources}">`;
        return html.replace("</head>", `  ${meta}\n</head>`);
      },
    },
  };
}
