// Plugin del build (D-V32): agrega a index.html una política CSP (Content Security Policy) que limita
// connect-src al origen exacto de la API. El navegador la aplica junto con la cabecera de CloudFront,
// que conserva el comodín regional: queda la URL exacta.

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
 * @param {{ apiUrl?: string }} [options] `apiUrl` es el valor de VITE_RADAR_API_URL.
 * @returns {object} Plugin de Vite que solo actúa en el build.
 */
export function connectSrcCspPlugin({ apiUrl } = {}) {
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
        const meta = `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${origin}">`;
        return html.replace("</head>", `  ${meta}\n</head>`);
      },
    },
  };
}
