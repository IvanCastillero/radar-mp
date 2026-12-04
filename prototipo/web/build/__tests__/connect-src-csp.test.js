// @vitest-environment node
import { describe, expect, it } from "vitest";
import createConfig from "../../vite.config.js";
import { connectSrcCspPlugin } from "../connect-src-csp.js";

const HTML = "<!doctype html><html><head><title>x</title></head><body></body></html>";

function transform(apiUrl) {
  const plugin = connectSrcCspPlugin({ apiUrl });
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
