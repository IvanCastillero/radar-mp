import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getCostAssumptions } from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import AssumptionsTableModal from "components/radar-mp/cost/AssumptionsTableModal.jsx";

describe("AssumptionsTableModal", () => {
  it("TC-F1-72: muestra las 11 categorías con unidades, los valores generales y se cierra", async () => {
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    const table = await getCostAssumptions();
    const onClose = vi.fn();

    render(<AssumptionsTableModal visible table={table} onClose={onClose} />);

    const dialog = screen.getByRole("dialog");
    const headers = Array.from(dialog.querySelectorAll(".ant-table-thead th")).map((th) => th.textContent);
    expect(headers).toEqual([
      "Categoría", "Qué cubre", "Probabilidad de que ocurra la falla (12 meses)", "Horas de caída", "Otros costos directos",
      "Horas extra de GBM", "Horas para actuar", "Equipo o licencia",
    ]);
    expect(dialog.querySelectorAll(".ant-table-tbody tr")).toHaveLength(11);
    expect(within(dialog).getByText(/Tarifa de horas extra de GBM: 45 – 65 USD\/h\. Tarifa de ejecución: 50 – 70 USD\/h\./)).toBeInTheDocument();
    expect(within(dialog).getByText("1,000 – 10,000 USD")).toBeInTheDocument();
    // TC-F1-150 (5.3): qué cubre cada categoría y qué significa cada columna.
    const descriptions = Array.from(dialog.querySelectorAll(".ant-table-tbody tr"))
      .map((row) => row.querySelectorAll("td")[1].textContent);
    expect(descriptions.every((text) => text.length > 20)).toBe(true);
    expect(within(dialog).getByText("Respaldos que fallan o datos sin protección. Se costea perder datos y recuperarlos.")).toBeInTheDocument();
    expect(within(dialog).getByText("Qué significa cada columna")).toBeInTheDocument();
    const meanings = Array.from(dialog.querySelectorAll(".radar-mp-cost-meaning dt")).map((dt) => dt.textContent);
    expect(meanings).toEqual([
      "Probabilidad de que ocurra la falla (12 meses)", "Horas de caída", "Otros costos directos",
      "Horas extra de GBM", "Horas para actuar", "Equipo o licencia",
    ]);
    expect(within(dialog).getByText(/^Horas que el equipo de GBM trabajaría fuera de horario/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalled();
  });
});
