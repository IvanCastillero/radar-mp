import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(rootDir, "src");
const sessionDataset = path.resolve(srcDir, "api/mocks/radar-mp/fixtures/session.json");

// Los alias replican el baseUrl de jsconfig.json del Hub: imports relativos a src/.
export default defineConfig(({ command, mode }) => {
  // El build nunca debe empaquetar los datos de la muestra (GBM Sensitivo).
  if (command === "build" && fs.existsSync(sessionDataset)) {
    throw new Error("Existe fixtures/session.json: bórrelo o muévalo antes de compilar. El build no puede incluir datos de la muestra.");
  }
  const env = loadEnv(mode, rootDir, "VITE_");
  const usesSession = (process.env.VITE_RADAR_DATASET || env.VITE_RADAR_DATASET) === "session";

  return {
    plugins: [react()],
    // antd 3 arrastra librerías antiguas (draft-js, fbjs) que esperan la variable
    // `global` de Node; en el navegador se apunta a globalThis.
    define: { global: "globalThis" },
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
