// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import createConfig from "../../vite.config.js";
import { connectSrcCspPlugin } from "../connect-src-csp.js";

const HTML = "<!doctype html><html><head><title>x</title></head><body></body></html>";

function transform(apiUrl, clarityId) {
  const plugin = connectSrcCspPlugin({ apiUrl, clarityId });
  return plugin.transformIndexHtml.handler(HTML);
}

describe("TC-F1-141: CSP con la URL exacta de la API", () => {
  it("agrega la etiqueta meta con el origen, sin ruta ni barra final", () => {
    const html = transform("https://abc.execute-api.us-east-1.amazonaws.com/");

    expect(html).toContain(
      "<meta http-equiv=\"Content-Security-Policy\" content=\"connect-src 'self' https://abc.execute-api.us-east-1.amazonaws.com\">",
    );
  });

  it("descarta la ruta si la URL la trae", () => {
    expect(transform("https://abc.execute-api.us-east-1.amazonaws.com/etapa/v1")).toContain(
      "connect-src 'self' https://abc.execute-api.us-east-1.amazonaws.com\"",
    );
  });

  it("sin la variable no cambia el HTML", () => {
    expect(transform(undefined)).toBe(HTML);
    expect(transform("")).toBe(HTML);
  });

  it.each(["http://abc.execute-api.us-east-1.amazonaws.com", "esto no es una url", "ftp://x.test"])(
    "con %s el build falla",
    (apiUrl) => {
      expect(() => transform(apiUrl)).toThrow(/VITE_RADAR_API_URL/);
    },
  );

  it("vite.config.js registra el plugin", () => {
    const config = createConfig({ command: "build", mode: "production" });

    expect(config.plugins.flat().some((plugin) => plugin && plugin.name === "radar-mp-connect-src-csp")).toBe(true);
  });
});

const API = "https://abc.execute-api.us-east-1.amazonaws.com";

describe("TC-F1-202: CSP con los dominios de Clarity", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("con apiUrl y clarityId agrega los dominios de Clarity a connect-src", () => {
    expect(transform(API, "zp3tpbep3l")).toContain(
      `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${API} https://*.clarity.ms https://c.bing.com">`,
    );
  });

  it("sin clarityId la etiqueta meta es la misma de la versión 6", () => {
    expect(transform(API, undefined)).toBe(transform(API));
    expect(transform(API, "")).toBe(transform(API));
    expect(transform(API)).not.toContain("clarity");
  });

  it("sin apiUrl no hay etiqueta meta, con o sin clarityId", () => {
    expect(transform(undefined, "zp3tpbep3l")).toBe(HTML);
  });

  it("vite.config.js pasa VITE_CLARITY_ID al plugin", () => {
    vi.stubEnv("VITE_RADAR_API_URL", API);
    vi.stubEnv("VITE_CLARITY_ID", "zp3tpbep3l");
    const config = createConfig({ command: "build", mode: "production" });
    const plugin = config.plugins.flat().find((item) => item && item.name === "radar-mp-connect-src-csp");

    expect(plugin.transformIndexHtml.handler(HTML)).toContain("https://*.clarity.ms");
  });
});
