import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import Index from "views/radar-mp/Index.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

vi.mock("api/services/radar-mp.service.js", () => ({
  getMe: vi.fn(),
  getClients: vi.fn(),
  getRecommendations: vi.fn(),
  getCostEstimates: vi.fn(),
  getCostAssumptions: vi.fn(),
  getSessionSummary: vi.fn(),
  getCostSummary: vi.fn(),
  exportSessionSummary: vi.fn(),
  exportCostSummary: vi.fn(),
  saveClassification: vi.fn(),
  saveCostAdjustment: vi.fn(),
  saveCostRating: vi.fn(),
  searchProposals: vi.fn(),
  isBackendEnabled: vi.fn(),
  trackEvent: vi.fn(),
}));

const recommendationOf = (clientId) => ({
  id: `r-${clientId}`, position: 1, priority: "high", priorityReason: "Motivo", text: `Texto de ${clientId}`,
  risk: "Si no se actúa, falla.", isNew: false, sources: [{ type: "IN", reference: "IN-000412", date: null }],
  classification: "pending", reason: null,
});

const costRowOf = (clientId) => ({
  id: `r-${clientId}`, position: 1, priority: "high", priorityReason: "Motivo", text: `Texto de ${clientId}`,
  risk: "Si no se actúa, falla.", riskCategory: null, categoryLabel: null, categorySource: null,
  tableAssumptions: null, assumptions: null, adjustedFields: [], estimate: null, notApplicable: false,
  rating: "pending", reason: null,
});

function renderIndex(search = "") {
  return render(
    <MemoryRouter initialEntries={[`/main/radar-mp${search}`]}>
      <Index />
    </MemoryRouter>,
  );
}

const trackedTypes = () => service.trackEvent.mock.calls.map(([type]) => type);

beforeEach(() => {
  vi.resetAllMocks();
  service.isBackendEnabled.mockReturnValue(false);
  service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL", sdlCode: null, linkStatus: "valid" });
  service.getClients.mockResolvedValue([
    { id: "c1", name: "Cliente Alfa", lastSearchAt: null },
    { id: "c2", name: "Cliente Beta", lastSearchAt: null },
  ]);
  service.getRecommendations.mockImplementation(async (clientId) => ({
    criterion: "Criterio", lastSearchAt: null, recommendations: [recommendationOf(clientId)],
  }));
  service.getCostEstimates.mockImplementation(async (clientId) => ({
    clientId, clientName: clientId, hourlyCost: null, recommendations: [costRowOf(clientId)],
  }));
  service.getCostAssumptions.mockResolvedValue({ isProvisional: true, globals: { offHoursRate: [45, 65], actionRate: [50, 70] }, categories: [] });
  service.getSessionSummary.mockResolvedValue([{
    clientId: "c1", clientName: "Cliente Alfa", classifiedCount: 1, totalCount: 1, correctPercentage: 100, toClientCount: 1, toSalesCount: 0,
  }]);
  service.getCostSummary.mockResolvedValue({
    clients: [],
    total: {
      clientId: null, clientName: null, highRatedCount: 1, highTotalCount: 1, credibleWouldUseCount: 1,
      credibleWouldUsePercentage: 100, credibleWouldNotUseCount: 0, notCredibleCount: 0, adjustedCount: 0,
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TC-F1-111: eventos de Index", () => {
  it("registra site_opened una vez tras getMe válido y tab_changed con la clave al cambiar de pestaña", async () => {
    renderIndex();
    await screen.findByRole("tab", { name: "Resumen de la sesión" });

    expect(service.trackEvent.mock.calls).toEqual([["site_opened"]]);

    fireEvent.click(screen.getByRole("tab", { name: "Resumen de la sesión" }));
    await waitFor(() => expect(service.trackEvent).toHaveBeenCalledWith("tab_changed", { tab: "resumen" }));
    fireEvent.click(screen.getByRole("tab", { name: "Mis clientes" }));
    await waitFor(() => expect(service.trackEvent).toHaveBeenCalledWith("tab_changed", { tab: "clientes" }));

    expect(trackedTypes().filter((type) => type === "site_opened")).toHaveLength(1);
  });

  it("no registra site_opened con un enlace no válido, con error de carga ni con acceso denegado", async () => {
    service.getMe.mockResolvedValueOnce({ displayName: null, role: null, sdlCode: null, linkStatus: "invalid" });
    const { unmount } = renderIndex();
    await screen.findByText("Este enlace no es válido. Pide tu enlace a quien te invitó.");
    unmount();

    service.getMe.mockRejectedValueOnce({ apiMessage: "Fallo" });
    renderIndex();
    await screen.findByText("Fallo");

    expect(service.trackEvent).not.toHaveBeenCalled();
  });

  it("ProposalsTab registra client_opened con el id al mostrar un cliente y al cambiarlo, sin duplicar", async () => {
    const { container } = renderIndex("?tab=propuestas&client=c1");
    await screen.findByText("Texto de c1");

    await waitFor(() => expect(service.trackEvent).toHaveBeenCalledWith("client_opened", { clientId: "c1" }));
    // Un re-render sin cambio de cliente (filtro de prioridad) no repite el evento.
    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));
    expect(service.trackEvent.mock.calls.filter(([type]) => type === "client_opened")).toHaveLength(1);

    await chooseOption(container.querySelector(".radar-mp-toolbar"), "Cliente Beta");
    await screen.findByText("Texto de c2");

    const opened = service.trackEvent.mock.calls.filter(([type]) => type === "client_opened");
    expect(opened).toEqual([["client_opened", { clientId: "c1" }], ["client_opened", { clientId: "c2" }]]);
  });
});

describe("TC-F1-120: con backend no hay exportaciones ni aviso al salir", () => {
  async function openSummary() {
    renderIndex("?tab=resumen");
    await screen.findByText("Cliente Alfa");
    await screen.findByText("Calculadora del costo de no actuar");
  }

  it("con backend, Resumen muestra sus tablas sin los dos botones de exportar", async () => {
    service.isBackendEnabled.mockReturnValue(true);

    await openSummary();

    expect(screen.queryByRole("button", { name: "Exportar resumen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Exportar calificaciones del costo" })).not.toBeInTheDocument();
  });

  it("sin backend, los dos botones están como en la versión 4", async () => {
    await openSummary();

    expect(screen.getByRole("button", { name: "Exportar resumen" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar calificaciones del costo" })).toBeInTheDocument();
  });

  it.each([
    ["con backend no registra beforeunload aunque haya respuestas", true, 0],
    ["sin backend lo registra al haber respuestas", false, 1],
  ])("%s", async (_, enabled, expected) => {
    service.isBackendEnabled.mockReturnValue(enabled);
    service.saveClassification.mockResolvedValue({ ...recommendationOf("c1"), classification: "toClient" });
    const addSpy = vi.spyOn(window, "addEventListener");

    const { container } = renderIndex("?tab=propuestas&client=c1");
    await screen.findByText("Texto de c1");
    await chooseOption(container.querySelector("tbody tr"), "Llevar al cliente");
    await waitFor(() => expect(service.saveClassification).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(addSpy.mock.calls.filter(([type]) => type === "beforeunload")).toHaveLength(expected);
  });
});
