import { beforeEach, describe, expect, it } from "vitest";
import { getClients, getRecommendations, searchProposals } from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";

// HTML compartible: las propuestas con pendingSearch aparecen solo después de «Buscar propuestas».
const proposal = (id, clientId, extra = {}) => ({
  id, clientId, priority: "high", priorityReason: "Producto fuera de soporte", text: `Propuesta ${id}.`,
  risk: "Si no se actúa, x.", isNew: false, sources: [{ type: "MP", reference: "MP-1", date: "2026-11-25" }], ...extra,
});

const dataset = {
  generatedAt: "2026-11-23T15:00:00.000Z", criterion: "Criterio", sdl: { displayName: "SDL de prueba" },
  clients: [
    { id: "c1", name: "Cliente Alfa", segment: "Value", lastSearchAt: "2026-11-23T15:00:00.000Z" },
    { id: "c2", name: "Cliente Beta", segment: "Value", lastSearchAt: "2026-11-23T15:00:00.000Z" },
  ],
  recommendations: [
    proposal("c1-r01", "c1"),
    proposal("c1-r02", "c1", { isNew: true, pendingSearch: true }),
    proposal("c1-r03", "c1", { isNew: true, pendingSearch: true }),
    proposal("c2-r01", "c2"),
  ],
};

beforeEach(() => {
  resetMockStore({ latencyMs: 0, searchLatencyMs: 0, dataset });
});

describe("propuestas pendientes de búsqueda", () => {
  it("no se muestran antes de buscar", async () => {
    const { recommendations } = await getRecommendations("c1");
    const clients = await getClients();

    expect(recommendations.map((item) => item.id)).toEqual(["c1-r01"]);
    expect(clients.find((client) => client.id === "c1")).toMatchObject({ recommendationCount: 1, newCount: 0 });
  });

  it("la búsqueda las muestra y las cuenta como nuevas", async () => {
    const result = await searchProposals("c1");
    const { recommendations } = await getRecommendations("c1");

    expect(result).toMatchObject({ clientId: "c1", newCount: 2, revealedCount: 2 });
    expect(recommendations.map((item) => item.id).sort()).toEqual(["c1-r01", "c1-r02", "c1-r03"]);
    expect(recommendations.filter((item) => item.isNew)).toHaveLength(2);
  });

  it("una segunda búsqueda no revela nada y no afecta a otros clientes", async () => {
    await searchProposals("c1");
    const again = await searchProposals("c1");
    const other = await searchProposals("c2");

    expect(again.revealedCount).toBe(0);
    expect(again.newCount).toBe(2);
    expect(other).toMatchObject({ newCount: 0, revealedCount: 0 });
  });
});
