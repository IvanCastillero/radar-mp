// @vitest-environment node
// vite.config.js carga esbuild, que no arranca bajo jsdom: este archivo corre en Node.
import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import createConfig from "../../vite.config.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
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

  it("TC-F1-202: el build del sitio estático con respuestas locales exige un VITE_CLARITY_ID válido", () => {
    vi.stubEnv("VITE_RADAR_SINGLE_FILE", "true");
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    vi.stubEnv("VITE_CLARITY_ID", "");
    expect(() => createConfig({ command: "build", mode: "production" })).toThrow(/VITE_CLARITY_ID/);

    vi.stubEnv("VITE_CLARITY_ID", "zp3<b>");
    expect(() => createConfig({ command: "build", mode: "production" })).toThrow(/VITE_CLARITY_ID/);

    vi.stubEnv("VITE_CLARITY_ID", "zp3tpbep3l");
    expect(() => createConfig({ command: "build", mode: "production" })).not.toThrow();
  });

  it("TC-F1-202: build:html (sin respuestas locales) y el build normal no exigen VITE_CLARITY_ID", () => {
    vi.stubEnv("VITE_CLARITY_ID", "");
    vi.stubEnv("VITE_RADAR_SINGLE_FILE", "true");
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "");
    expect(() => createConfig({ command: "build", mode: "production" })).not.toThrow();

    vi.stubEnv("VITE_RADAR_SINGLE_FILE", "");
    vi.stubEnv("VITE_RADAR_LOCAL_ANSWERS", "true");
    expect(() => createConfig({ command: "build", mode: "production" })).not.toThrow();
  });
});
