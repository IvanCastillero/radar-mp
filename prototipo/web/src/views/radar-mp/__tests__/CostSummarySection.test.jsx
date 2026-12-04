import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import CostSummarySection from "views/radar-mp/CostSummarySection.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({
  isBackendEnabled: vi.fn(() => false),
  trackEvent: vi.fn(),
  getCostSummary: vi.fn(),
  exportCostSummary: vi.fn(),
}));

const summaryRow = (overrides) => ({
  clientId: "c1", clientName: "Cliente Alfa", highRatedCount: 2, highTotalCount: 2, credibleWouldUseCount: 1,
  credibleWouldUsePercentage: 50, credibleWouldNotUseCount: 0, notCredibleCount: 1, adjustedCount: 1, ...overrides,
});

const SUMMARY = {
  clients: [
    summaryRow(),
    summaryRow({
      clientId: "c3", clientName: "Cliente Gamma", highRatedCount: 0, highTotalCount: 0, credibleWouldUseCount: 0,
      credibleWouldUsePercentage: null, notCredibleCount: 0, adjustedCount: 0,
    }),
  ],
  // Un porcentaje que no sale de los conteos de la fila: la vista no debe recalcularlo.
  total: summaryRow({ clientId: null, clientName: null, credibleWouldUsePercentage: 67 }),
};

describe("CostSummarySection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("TC-F1-84: muestra la señal de ASM-02 con los números del service", async () => {
    service.getCostSummary.mockResolvedValue(SUMMARY);

    const { container } = render(<CostSummarySection />);

    expect(await screen.findByText("Calculadora del costo de no actuar")).toBeInTheDocument();
    expect(screen.getByText(/Se confirma con 60% o más\./)).toBeInTheDocument();
    const rows = container.querySelectorAll(".ant-table-tbody tr");
    expect(rows).toHaveLength(3);
    const alfa = within(rows[0]);
    expect(alfa.getByText("Cliente Alfa")).toBeInTheDocument();
    expect(alfa.getByText("2 de 2")).toBeInTheDocument();
    expect(alfa.getByText("1 (50%)")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Sin datos")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Total")).toBeInTheDocument();
    expect(within(rows[2]).getByText("1 (67%)")).toBeInTheDocument();
  });

  it("TC-F1-84: sin calificaciones muestra el mensaje vacío", async () => {
    service.getCostSummary.mockResolvedValue({
      clients: [summaryRow({ highRatedCount: 0, credibleWouldUseCount: 0, credibleWouldUsePercentage: null, notCredibleCount: 0, adjustedCount: 0 })],
      total: summaryRow({ highRatedCount: 0, credibleWouldUseCount: 0, credibleWouldUsePercentage: null, notCredibleCount: 0, adjustedCount: 0 }),
    });

    render(<CostSummarySection />);

    expect(await screen.findByText("Todavía no ha calificado ninguna propuesta.")).toBeInTheDocument();
  });

  it("TC-F1-85: exporta por el service con createObjectURL y libera la URL después", async () => {
    service.getCostSummary.mockResolvedValue(SUMMARY);
    const blob = new Blob(["x"], { type: "text/csv" });
    service.exportCostSummary.mockResolvedValue({ fileName: "radar-mp-costo-2026-11-12-1500.csv", blob });
    const createSpy = vi.fn(() => "blob:prueba");
    const revokeSpy = vi.fn();
    URL.createObjectURL = createSpy;
    URL.revokeObjectURL = revokeSpy;
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() {
      expect(this.download).toBe("radar-mp-costo-2026-11-12-1500.csv");
      expect(this.href).toBe("blob:prueba");
      // En el mismo ciclo del clic la URL todavía no se libera.
      expect(revokeSpy).not.toHaveBeenCalled();
    });

    render(<CostSummarySection />);
    fireEvent.click(await screen.findByRole("button", { name: "Exportar calificaciones del costo" }));

    await waitFor(() => expect(clickSpy).toHaveBeenCalled());
    expect(createSpy).toHaveBeenCalledWith(blob);
    await waitFor(() => expect(revokeSpy).toHaveBeenCalledWith("blob:prueba"));
    expect(openSpy).not.toHaveBeenCalled();
    clickSpy.mockRestore();
    openSpy.mockRestore();
  });
});
