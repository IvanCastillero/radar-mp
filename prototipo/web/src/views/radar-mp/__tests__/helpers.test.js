import { describe, expect, it } from "vitest";
import { TAB_KEYS, buildSearch, getSdlParam } from "views/radar-mp/helpers.js";

describe("buildSearch", () => {
  it("TC-F1-105: sin sdl conserva el formato de siempre", () => {
    expect(buildSearch(TAB_KEYS.PROPOSALS, "c1", "r01")).toBe("?tab=propuestas&client=c1&rec=r01");
    expect(buildSearch(TAB_KEYS.CLIENTS)).toBe("?tab=clientes");
  });

  it("TC-F1-105: agrega sdl al final, después de tab, client y rec", () => {
    expect(buildSearch(TAB_KEYS.PROPOSALS, "c1", "r01", "T4K2Q8M1ZP")).toBe("?tab=propuestas&client=c1&rec=r01&sdl=T4K2Q8M1ZP");
    expect(buildSearch(TAB_KEYS.SUMMARY, undefined, undefined, "T4K2Q8M1ZP")).toBe("?tab=resumen&sdl=T4K2Q8M1ZP");
  });

  it("TC-F1-105: un sdl vacío o nulo no se agrega", () => {
    expect(buildSearch(TAB_KEYS.CLIENTS, undefined, undefined, null)).toBe("?tab=clientes");
    expect(buildSearch(TAB_KEYS.CLIENTS, undefined, undefined, "")).toBe("?tab=clientes");
  });
});

describe("getSdlParam", () => {
  it("TC-F1-105: lee sdl de una cadena de búsqueda y da null si falta", () => {
    expect(getSdlParam("?tab=clientes&sdl=T4K2Q8M1ZP")).toBe("T4K2Q8M1ZP");
    expect(getSdlParam("?tab=clientes")).toBeNull();
    expect(getSdlParam("")).toBeNull();
  });
});
