// @vitest-environment node
// vite.config.js carga esbuild, que no arranca bajo jsdom: este archivo corre en Node.
import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import createConfig from "../../vite.config.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("vite.config.js", () => {
  it("TC-F1-107: el build sigue fallando si existe fixtures/session.json", () => {
    const original = fs.existsSync;
    vi.spyOn(fs, "existsSync").mockImplementation((file) => (
      String(file).endsWith("fixtures/session.json") ? true : original(file)
    ));

    expect(() => createConfig({ command: "build", mode: "production" })).toThrow(/session\.json/);
  });

  it("TC-F1-107: registra el plugin de conjuntos ficticios", () => {
    const config = createConfig({ command: "build", mode: "production" });

    expect(config.plugins.flat().some((plugin) => plugin && plugin.name === "radar-mp-fictitious-datasets")).toBe(true);
  });

  it("el build convierte require() en módulos mixtos y registra el plugin de íconos", () => {
    const config = createConfig({ command: "build", mode: "production" });

    expect(config.build.commonjsOptions.transformMixedEsModules).toBe(true);
    expect(config.plugins.flat().some((plugin) => plugin && plugin.name === "radar-mp-antd-icons")).toBe(true);
  });
});
