import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import SummaryTab from "views/radar-mp/SummaryTab.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({
  isBackendEnabled: vi.fn(() => false),
  trackEvent: vi.fn(),
  getSessionSummary: vi.fn(),
  exportSessionSummary: vi.fn(),
}));

const SUMMARY = [
  { clientId: "c1", clientName: "Cliente Alfa", classifiedCount: 2, totalCount: 5, correctPercentage: 75, toClientCount: 1, toSalesCount: 1 },
  { clientId: "c2", clientName: "Cliente Beta", classifiedCount: 0, totalCount: 3, correctPercentage: null, toClientCount: 0, toSalesCount: 0 },
];

function renderTab() {
  return render(
    <MemoryRouter>
      <SummaryTab />
    </MemoryRouter>,
  );
}

describe("SummaryTab", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [true, "Señales de ASM-01 a partir de sus clasificaciones. Sus respuestas se guardan solas."],
    [false, "Señales de ASM-01 a partir de sus clasificaciones. Se exporta al cerrar la sesión de prueba."],
  ])("TC-F1-135: con isBackendEnabled %s el subtítulo es el esperado", async (enabled, subtitle) => {
    service.isBackendEnabled.mockReturnValue(enabled);
    service.getSessionSummary.mockResolvedValue(SUMMARY);

    renderTab();

    expect(await screen.findByText(subtitle)).toBeInTheDocument();
  });

  it("TC-F1-32: muestra «2 de 5», «75%», «Sin datos» y los conteos del service", async () => {
    service.getSessionSummary.mockResolvedValue(SUMMARY);

    renderTab();

    expect(await screen.findByText("2 de 5")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Sin datos")).toBeInTheDocument();
    expect(screen.getByText("0 de 3")).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual(["Cliente", "Clasificadas", "Correctas", "Llevar al cliente", "Llevar a comercial"]);
    expect(screen.getByText("Correctas = clasificadas que no se marcaron como «Incorrecta».")).toBeInTheDocument();
  });

  it("TC-F1-33: «Exportar resumen» crea la URL, hace clic en un enlace con download y la libera", async () => {
    const blob = new Blob(["a"], { type: "text/csv;charset=utf-8" });
    service.getSessionSummary.mockResolvedValue(SUMMARY);
    service.exportSessionSummary.mockResolvedValue({ fileName: "radar-mp-resumen-2026-11-09-1500.csv", blob });
    URL.createObjectURL = vi.fn(() => "blob:prueba");
    URL.revokeObjectURL = vi.fn();
    const clicked = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function recordClick() {
      clicked.push({ download: this.download, href: this.getAttribute("href") });
    });

    renderTab();
    await screen.findByText("2 de 5");
    fireEvent.click(screen.getByRole("button", { name: "Exportar resumen" }));

    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:prueba"));
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([{ download: "radar-mp-resumen-2026-11-09-1500.csv", href: "blob:prueba" }]);
  });

  it("si la exportación falla avisa con apiMessage", async () => {
    service.getSessionSummary.mockResolvedValue(SUMMARY);
    service.exportSessionSummary.mockRejectedValue({ message: "técnico", apiMessage: "No se pudo exportar." });

    renderTab();
    await screen.findByText("2 de 5");
    fireEvent.click(screen.getByRole("button", { name: "Exportar resumen" }));

    expect(await screen.findByText("No se pudo exportar.")).toBeInTheDocument();
  });

  it("TC-F1-25: Spin mientras la promesa no resuelve", () => {
    service.getSessionSummary.mockReturnValue(new Promise(() => {}));

    const { container } = renderTab();

    expect(container.querySelector(".ant-spin")).toBeInTheDocument();
  });

  it("TC-F1-25: vacío cuando ningún cliente tiene clasificadas", async () => {
    service.getSessionSummary.mockResolvedValue([{ ...SUMMARY[1] }]);

    renderTab();

    expect(await screen.findByText("Todavía no ha clasificado ninguna propuesta.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Exportar resumen" })).not.toBeInTheDocument();
  });

  it("TC-F1-25: error con role alert y Reintentar que vuelve a llamar al service", async () => {
    service.getSessionSummary.mockRejectedValueOnce({ message: "técnico", apiMessage: "No se pudo cargar la información. Intente de nuevo en unos minutos." });
    service.getSessionSummary.mockResolvedValue(SUMMARY);

    renderTab();

    expect(await screen.findByRole("alert")).not.toHaveTextContent("técnico");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("2 de 5")).toBeInTheDocument();
    expect(service.getSessionSummary).toHaveBeenCalledTimes(2);
  });
});
