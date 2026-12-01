// @vitest-environment node
import { describe, expect, it } from "vitest";
import { antdIconNames, antdIconsPlugin } from "../antd-icons.js";

describe("antdIconsPlugin", () => {
  const plugin = antdIconsPlugin();

  it("solo se aplica en el build y antes que los demás plugins", () => {
    expect(plugin.apply).toBe("build");
    expect(plugin.enforce).toBe("pre");
  });

  it("sustituye solo el módulo de íconos de antd", () => {
    expect(plugin.resolveId("@ant-design/icons/lib/dist")).toMatch(/radar-mp-antd-icons/);
    expect(plugin.resolveId("@ant-design/icons/lib/dist.js")).toBeNull();
    expect(plugin.resolveId("antd")).toBeNull();
  });

  it("exporta cada ícono por nombre y no exporta default", () => {
    const code = plugin.load(plugin.resolveId("@ant-design/icons/lib/dist"));
    const names = antdIconNames();

    expect(names.length).toBeGreaterThan(100);
    expect(names).not.toContain("default");
    expect(code).toContain(`export const ${names[0]} = icons.${names[0]};`);
    expect(code).not.toMatch(/export default/);
  });

  it("no carga otros módulos", () => {
    expect(plugin.load("otro-modulo")).toBeNull();
  });
});
