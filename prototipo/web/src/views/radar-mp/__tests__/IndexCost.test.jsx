import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import Index from "views/radar-mp/Index.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

vi.mock("api/services/radar-mp.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getClients: vi.fn(actual.getClients),
    getRecommendations: vi.fn(actual.getRecommendations),
    getCostEstimates: vi.fn(actual.getCostEstimates),
  };
});

function renderIndex(search) {
  return render(
    <MemoryRouter initialEntries={[`/main/radar-mp${search}`]}>
      <Index />
    </MemoryRouter>,
  );
}

const beforeUnloadCalls = (spy) => spy.mock.calls.filter(([type]) => type === "beforeunload");

describe("Index con la calculadora", () => {
  let addSpy;
  let removeSpy;

  beforeEach(() => {
    vi.clearAllMocks();
    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    addSpy = vi.spyOn(window, "addEventListener");
    removeSpy = vi.spyOn(window, "removeEventListener");
  });

  afterEach(() => {
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it("TC-F1-68: muestra exactamente tres pestañas, con «Propuestas y costo» en medio", async () => {
    renderIndex("?tab=propuestas&client=c1");

    expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Mis clientes", "Propuestas y costo", "Resumen de la sesión"]);
  });

  it("TC-F1-68: sin rol no monta la pestaña ni pide datos", async () => {
    resetMockStore({ latencyMs: 0, scenario: "denied", datasetName: "demo" });

    renderIndex("?tab=propuestas&client=c1");

    expect(await screen.findByText("No tiene acceso a este módulo")).toBeInTheDocument();
    expect(service.getClients).not.toHaveBeenCalled();
    expect(service.getRecommendations).not.toHaveBeenCalled();
    expect(service.getCostEstimates).not.toHaveBeenCalled();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("TC-F1-86: una calificación de costo activa el aviso al salir y se retira al quitarla", async () => {
    const { container } = renderIndex("?tab=propuestas&client=c1");
    await screen.findByText("Propuestas para Cliente Alfa");
    expect(beforeUnloadCalls(addSpy)).toHaveLength(0);

    const row = within(container.querySelector(".ant-table-tbody"))
      .getByText("Actualizar el sistema operativo", { exact: false }).closest("tr");
    // La segunda pregunta de «Tu evaluación» es la del costo.
    const costQuestion = row.querySelectorAll(".radar-mp-evaluation__question")[1];
    await chooseOption(costQuestion, "Creíble y lo usaría");
    await waitFor(() => expect(beforeUnloadCalls(addSpy)).toHaveLength(1));

    await chooseOption(costQuestion, "Sin calificar");
    await waitFor(() => expect(beforeUnloadCalls(removeSpy)).toHaveLength(1));
  });
});
