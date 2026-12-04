import { describe, expect, it } from "vitest";
import { COUNTRIES, TAB_KEYS, buildSearch, filterAndSortRows, filterClients, getSdlParam, normalizeSearchText } from "views/radar-mp/helpers.js";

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

describe("normalizeSearchText y filterClients (5.5)", () => {
  const clients = [
    { id: "c4", name: "Cliente Delta", country: "PA" },
    { id: "c5", name: "Cliente Épsilon", country: "CR" },
    { id: "c6", name: "Cliente Zeta", country: "PA" },
  ];

  it("TC-F1-172: normaliza acentos, mayúsculas y espacios", () => {
    expect(normalizeSearchText("  Épsilon ")).toBe("epsilon");
    expect(normalizeSearchText(undefined)).toBe("");
  });

  it("TC-F1-172: la lista de países trae los siete de la sección 13.2", () => {
    expect(COUNTRIES).toEqual({
      CR: "Costa Rica", DO: "República Dominicana", GT: "Guatemala", HN: "Honduras", NI: "Nicaragua", PA: "Panamá", SV: "El Salvador",
    });
  });

  it("TC-F1-172: filtra por nombre, por país, por los dos y sin filtros", () => {
    const ids = (list) => list.map((client) => client.id);
    expect(ids(filterClients(clients, { name: "EPSI", country: "all" }))).toEqual(["c5"]);
    expect(ids(filterClients(clients, { name: "", country: "PA" }))).toEqual(["c4", "c6"]);
    expect(ids(filterClients(clients, { name: "epsilon", country: "PA" }))).toEqual([]);
    expect(ids(filterClients(clients, { name: "", country: "all" }))).toEqual(["c4", "c5", "c6"]);
  });

  it("TC-F1-172: un texto con forma de expresión regular no lanza y no deja ninguno", () => {
    expect(filterClients(clients, { name: "(a+)+$", country: "all" })).toEqual([]);
    expect(filterClients(clients, { name: "[", country: "all" })).toEqual([]);
  });
});

describe("filterAndSortRows (5.5)", () => {
  const row = (id, priority, latestSourceDate) => ({ id, priority, recommendation: { latestSourceDate } });
  const rows = [
    row("a", "high", "2026-09-15"),
    row("b", "high", null),
    row("c", "medium", "2026-10-03"),
    row("d", "medium", "2026-09-15"),
    row("e", "low", "2026-10-10"),
  ];
  const ids = (list) => list.map((item) => item.id);

  it("TC-F1-173: filtra por prioridad y conserva el orden", () => {
    expect(ids(filterAndSortRows(rows, { priority: "medium", sort: "priority" }))).toEqual(["c", "d"]);
    expect(ids(filterAndSortRows(rows, { priority: "all", sort: "priority" }))).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("TC-F1-173: newest y oldest, con las sin fecha al final y el empate por prioridad", () => {
    expect(ids(filterAndSortRows(rows, { priority: "all", sort: "newest" }))).toEqual(["e", "c", "a", "d", "b"]);
    expect(ids(filterAndSortRows(rows, { priority: "all", sort: "oldest" }))).toEqual(["a", "d", "c", "e", "b"]);
  });

  it("TC-F1-173: no cambia la lista de entrada", () => {
    const copy = [...rows];
    filterAndSortRows(rows, { priority: "all", sort: "newest" });
    expect(rows).toEqual(copy);
  });
});
