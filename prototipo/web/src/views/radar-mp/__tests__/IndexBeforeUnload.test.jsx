import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import Index from "views/radar-mp/Index.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

vi.mock("api/services/radar-mp.service.js", () => ({
  isBackendEnabled: vi.fn(() => false),
  trackEvent: vi.fn(),
  getMe: vi.fn(),
  getClients: vi.fn(),
  getRecommendations: vi.fn(),
  getCostEstimates: vi.fn(),
  getCostAssumptions: vi.fn(),
  saveClassification: vi.fn(),
  saveCostAdjustment: vi.fn(),
  saveCostRating: vi.fn(),
}));

const RECOMMENDATION = {
  id: "r1", position: 1, priority: "high", priorityReason: "Motivo", text: "Texto de prueba", risk: "Si no se actúa, falla.",
  sources: [{ type: "IN", reference: "IN-000412", date: null }], classification: "pending", reason: null,
};

function beforeUnloadCalls(spy) {
  return spy.mock.calls.filter(([type]) => type === "beforeunload");
}

describe("beforeunload de Index", () => {
  let addSpy;
  let removeSpy;

  beforeEach(() => {
    vi.resetAllMocks();
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });
    service.getClients.mockResolvedValue([{ id: "c1", name: "Cliente Alfa" }]);
    service.getRecommendations.mockResolvedValue({ criterion: "Criterio", recommendations: [RECOMMENDATION] });
    // Fila de costo sin categoría: la pestaña unida la muestra sin cálculo (versión 4).
    service.getCostEstimates.mockResolvedValue({
      clientId: "c1",
      clientName: "Cliente Alfa",
      hourlyCost: null,
      recommendations: [{
        id: "r1", position: 1, priority: "high", priorityReason: "Motivo", text: "Texto de prueba",
        risk: "Si no se actúa, falla.", riskCategory: null, categoryLabel: null, categorySource: null,
        tableAssumptions: null, assumptions: null, adjustedFields: [], estimate: null, notApplicable: false,
        rating: "pending", reason: null,
      }],
    });
    service.getCostAssumptions.mockResolvedValue({ isProvisional: true, globals: { offHoursRate: [45, 65], actionRate: [50, 70] }, categories: [] });
    addSpy = vi.spyOn(window, "addEventListener");
    removeSpy = vi.spyOn(window, "removeEventListener");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("TC-F1-31: sin clasificaciones no registra el listener; con una sí; al desmontar lo retira", async () => {
    service.saveClassification.mockResolvedValue({ ...RECOMMENDATION, classification: "toClient" });

    const { container, unmount } = render(
      <MemoryRouter initialEntries={["/main/radar-mp?tab=propuestas&client=c1"]}>
        <Index />
      </MemoryRouter>,
    );
    await screen.findByText("Texto de prueba");
    expect(beforeUnloadCalls(addSpy)).toHaveLength(0);

    await chooseOption(container.querySelector("tbody tr"), "Llevar al cliente");

    await waitFor(() => expect(beforeUnloadCalls(addSpy)).toHaveLength(1));
    unmount();
    expect(beforeUnloadCalls(removeSpy)).toHaveLength(1);
    expect(beforeUnloadCalls(removeSpy)[0][1]).toBe(beforeUnloadCalls(addSpy)[0][1]);
  });
});
