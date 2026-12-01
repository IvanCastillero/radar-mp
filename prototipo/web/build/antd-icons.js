import { createRequire } from "node:module";

// antd 3 importa todos sus íconos con `import * as allIcons from "@ant-design/icons/lib/dist"`
// y registra cada clave. Ese archivo es CommonJS; al compilar para producción, Rollup agrega la clave
// `default` al espacio de nombres y antd falla con «Unknown theme type» (la página queda en blanco).
// En desarrollo no pasa porque esbuild resuelve la interoperabilidad de otra forma.
// Este plugin sustituye el módulo, solo en el build, por uno que exporta cada ícono por su nombre.

const require = createRequire(import.meta.url);
const ICONS_MODULE = "@ant-design/icons/lib/dist";
const VIRTUAL_ID = "\0radar-mp-antd-icons";

/**
 * Nombres de los íconos que exporta @ant-design/icons: los objetos con `theme`.
 * @returns {string[]} Nombres válidos como identificadores de JavaScript.
 */
export function antdIconNames() {
  const icons = require(ICONS_MODULE);
  return Object.keys(icons).filter((name) => icons[name] && typeof icons[name].theme === "string" && /^[A-Za-z_$][\w$]*$/.test(name));
}

/**
 * Plugin de Vite que reemplaza el módulo de íconos de antd 3 en el build.
 * @returns {import("vite").Plugin}
 */
export function antdIconsPlugin() {
  return {
    name: "radar-mp-antd-icons",
    apply: "build",
    enforce: "pre",
    resolveId(id) {
      return id === ICONS_MODULE ? VIRTUAL_ID : null;
    },
    load(id) {
      if (id !== VIRTUAL_ID) {
        return null;
      }
      const exports = antdIconNames().map((name) => `export const ${name} = icons.${name};`);
      return [`import * as all from "${ICONS_MODULE}.js";`, "const icons = all.default || all;", ...exports].join("\n");
    },
  };
}
