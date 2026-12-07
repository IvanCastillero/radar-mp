// TC-F1-202 (CA-V52): la CSP de la plantilla permite los dominios de Microsoft Clarity y no se abre de más.
// Se lee como texto, igual que TC-F1-119. La parte del plugin connectSrcCspPlugin está en
// web/build/__tests__/connect-src-csp.test.js, porque es código del build del sitio.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const deployDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../deploy");
const template = fs.readFileSync(path.join(deployDir, "template.yaml"), "utf8");
const readme = fs.readFileSync(path.join(deployDir, "README.md"), "utf8");

// Directivas de la CSP, como lista de { name, sources }.
function readCsp() {
  const value = template.match(/ContentSecurityPolicy:\s*(?:!Sub\s+)?"(default-src[^"\n]+)"/)?.[1];
  assert.ok(value, "falta la Content-Security-Policy");
  return Object.fromEntries(value.split("; ").map((directive) => {
    const [name, ...sources] = directive.split(" ");
    return [name, sources];
  }));
}

test("TC-F1-202: script-src permite a Clarity y no tiene 'unsafe-inline' ni 'unsafe-eval'", () => {
  const { "script-src": scriptSrc } = readCsp();
  assert.ok(scriptSrc, "falta script-src");
  assert.deepEqual(scriptSrc, ["'self'", "https://www.clarity.ms", "https://*.clarity.ms"]);
  assert.doesNotMatch(scriptSrc.join(" "), /unsafe-inline|unsafe-eval/);
});

test("TC-F1-202: connect-src e img-src permiten https://*.clarity.ms y https://c.bing.com", () => {
  const csp = readCsp();
  for (const directive of ["connect-src", "img-src"]) {
    assert.ok(csp[directive].includes("https://*.clarity.ms"), `${directive} sin *.clarity.ms`);
    assert.ok(csp[directive].includes("https://c.bing.com"), `${directive} sin c.bing.com`);
  }
});

test("TC-F1-202: conserva connect-src 'self' con la API, img-src con data:, object-src y frame-ancestors", () => {
  const csp = readCsp();
  assert.equal(csp["connect-src"][0], "'self'");
  assert.match(csp["connect-src"][1], /^https:\/\/\*\.execute-api\./);
  assert.ok(csp["img-src"].includes("'self'") && csp["img-src"].includes("data:"));
  assert.deepEqual(csp["object-src"], ["'none'"]);
  assert.deepEqual(csp["frame-ancestors"], ["'none'"]);
  assert.deepEqual(csp["default-src"], ["'self'"]);
  assert.deepEqual(csp["form-action"], ["'none'"]);
});

test("TC-F1-202: el README tiene la sección «Sitio estático con Clarity»", () => {
  const section = readme.match(/^## Sitio estático con Clarity[\s\S]*?(?=^## |$(?![\s\S]))/m)?.[0];
  assert.ok(section, "falta la sección");
  for (const pattern of [
    /VITE_CLARITY_ID=<ID> npm run build:s3/, /\.env\.local/, /dist-s3\/index\.html/, /\?sdl=<etiqueta>/,
    /Relaxed/, /Settings → Masking/, /favorit/, /30 días/,
  ]) {
    assert.match(section, pattern, `a la sección le falta ${pattern}`);
  }
});
