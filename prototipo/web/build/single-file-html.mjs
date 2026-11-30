#!/usr/bin/env node
// Pega el JS y el CSS del build dentro de index.html para obtener un solo archivo que se abre
// sin servidor (por ejemplo, compartido por Teams). Se usa después de un build con
// VITE_RADAR_SINGLE_FILE=true, que deja un solo JS y un solo CSS con las imágenes embebidas.
//
// Uso: node build/single-file-html.mjs <carpeta dist> <archivo de salida>

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [distDir, outputPath] = process.argv.slice(2);
if (!distDir || !outputPath) {
  console.error("Uso: node build/single-file-html.mjs <carpeta dist> <archivo de salida>");
  process.exit(2);
}

let html = readFileSync(join(distDir, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g)];
const styles = [...html.matchAll(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g)];
if (scripts.length !== 1 || styles.length !== 1 || /<link rel="modulepreload"/.test(html)) {
  console.error(`Se esperaba un JS y un CSS sin precargas; hay ${scripts.length} JS y ${styles.length} CSS.`);
  process.exit(1);
}
// Un «</script» dentro del código cerraría la etiqueta antes de tiempo.
const js = readFileSync(join(distDir, scripts[0][1]), "utf8").replace(/<\/script/gi, "<\\/script");
const css = readFileSync(join(distDir, styles[0][1]), "utf8").replace(/<\/style/gi, "<\\/style");
html = html
  .replace(styles[0][0], () => `<style>${css}</style>`)
  .replace(scripts[0][0], "")
  .replace("</body>", () => `<script type="module">${js}</script>\n</body>`);
writeFileSync(outputPath, html);
console.error(`Escrito ${outputPath} (${Math.round(Buffer.byteLength(html) / 1024)} KB).`);
