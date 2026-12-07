import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fictitiousDatasetsPlugin } from "./build/fictitious-datasets.js";
import { connectSrcCspPlugin } from "./build/connect-src-csp.js";
import { antdIconsPlugin } from "./build/antd-icons.js";

// Mismo formato que valida src/api/services/clarity.js (D-V54).
const CLARITY_ID_PATTERN = /^[a-z0-9]{6,20}$/;

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(rootDir, "src");
const sdlDatasetsDir = path.resolve(rootDir, "datasets/sdl");
const sessionDataset = path.resolve(srcDir, "api/mocks/radar-mp/fixtures/session.json");

// Los alias replican el baseUrl de jsconfig.json del Hub: imports relativos a src/.
export default defineConfig(({ command, mode }) => {
  // El build nunca debe empaquetar los datos de la muestra (GBM Sensitivo).
  if (command === "build" && fs.existsSync(sessionDataset)) {
    throw new Error("Existe fixtures/session.json: bórrelo o muévalo antes de compilar. El build no puede incluir datos de la muestra.");
  }
  const env = loadEnv(mode, rootDir, "VITE_");
  const datasetMode = process.env.VITE_RADAR_DATASET || env.VITE_RADAR_DATASET;
  const usesSession = datasetMode === "session";
  const singleFile = (process.env.VITE_RADAR_SINGLE_FILE || env.VITE_RADAR_SINGLE_FILE) === "true";
  const clarityId = process.env.VITE_CLARITY_ID || env.VITE_CLARITY_ID;
  const localAnswers = (process.env.VITE_RADAR_LOCAL_ANSWERS || env.VITE_RADAR_LOCAL_ANSWERS) === "true";
  // D-V56: el sitio estático que se publica (build:s3) es el que lleva Clarity; sin un ID válido no se arma.
  if (command === "build" && singleFile && localAnswers && !CLARITY_ID_PATTERN.test(clarityId || "")) {
    throw new Error("build:s3 necesita VITE_CLARITY_ID con formato válido (6 a 20 letras minúsculas o dígitos).");
  }

  return {
    plugins: [
      // El build de producción de antd 3 necesita estas dos correcciones para no quedar en blanco.
      antdIconsPlugin(),
      react(),
      // D-V03: valida y publica los conjuntos por SDL; el build falla si alguno no es ficticio.
      fictitiousDatasetsPlugin({ dir: sdlDatasetsDir, command, serveSdl: datasetMode === "sdl" }),
      // D-V32: limita connect-src al origen exacto de la API cuando VITE_RADAR_API_URL existe.
      // D-V62: con VITE_CLARITY_ID agrega también los dominios de Clarity.
      connectSrcCspPlugin({ apiUrl: process.env.VITE_RADAR_API_URL || env.VITE_RADAR_API_URL, clarityId }),
    ],
    // antd 3 arrastra librerías antiguas (draft-js, fbjs) que esperan la variable
    // `global` de Node; en el navegador se apunta a globalThis.
    // __CLARITY_AVAILABLE__: un build sin VITE_CLARITY_ID (por ejemplo build:html) no lleva el código de Clarity.
    define: { global: "globalThis", __CLARITY_AVAILABLE__: JSON.stringify(command !== "build" || Boolean(clarityId)) },
    // rc-menu (antd 3) llama a require() dentro de un módulo ES; sin esto, el build no arranca.
    build: {
      commonjsOptions: { transformMixedEsModules: true },
      // HTML compartible (VITE_RADAR_SINGLE_FILE=true): un solo archivo de JS y CSS, sin cargas
      // diferidas e imágenes embebidas, para pegarlos dentro del HTML con build/single-file-html.mjs.
      ...(singleFile ? {
        assetsInlineLimit: 100_000_000,
        cssCodeSplit: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      } : {}),
    },
    ...(singleFile ? { base: "./" } : {}),
    resolve: {
      alias: [
        { find: /^(views|components|api|helpers|hooks|assets)\//, replacement: `${srcDir}/$1/` },
      ],
    },
    server: {
      host: "localhost",
      port: 5173,
      strictPort: true,
      // Sin CORS: ninguna página de otro origen puede leer archivos del servidor de
      // desarrollo (por ejemplo session.json). Se fija aquí en lugar de depender del valor por defecto de cada versión de Vite.
      cors: false,
      // Con el conjunto demo, el servidor de desarrollo no entrega session.json por URL.
      fs: { deny: [".env", ".env.*", "*.{crt,pem}", ...(usesSession ? [] : ["**/fixtures/session*.json"])] },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./vitest.setup.js"],
      css: false,
    },
  };
});
