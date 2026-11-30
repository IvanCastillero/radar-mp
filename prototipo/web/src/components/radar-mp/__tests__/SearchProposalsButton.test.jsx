import React from "react";
import { MemoryRouter } from "react-router-dom";
import { notification } from "antd";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { pluralize } from "views/radar-mp/helpers.js";
import SearchProposalsButton from "components/radar-mp/recommendations/SearchProposalsButton.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({ searchProposals: vi.fn(), trackEvent: vi.fn() }));

const SEARCH_DESCRIPTION = "En el prototipo la búsqueda es simulada: las propuestas ya están cargadas. "
  + "En la versión final, esto analizaría los informes y bitácoras más recientes del cliente.";

function renderButton(lastSearchAt = "2026-11-04T13:00:00.000Z") {
  return render(
    <MemoryRouter initialEntries={["/main/radar-mp?tab=propuestas&client=c1"]}>
      <SearchProposalsButton clientId="c1" clientName="Cliente Alfa" lastSearchAt={lastSearchAt} />
    </MemoryRouter>,
  );
}

describe("SearchProposalsButton", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Los avisos de antd viven fuera del árbol de prueba y se acumularían entre casos.
    notification.destroy();
  });

  it("TC-F1-40: queda en carga, avisa el resultado sin enlaces y actualiza la fecha", async () => {
    let resolve;
    service.searchProposals.mockReturnValue(new Promise((res) => { resolve = res; }));

    renderButton();
    expect(screen.getByText("Última búsqueda: 2026-11-04")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: /Buscar propuestas/ });
    fireEvent.click(button);
    fireEvent.click(button);

    const loading = await screen.findByRole("button", { name: /Buscando propuestas\.\.\./ });
    expect(loading).toHaveClass("ant-btn-loading");
    expect(service.searchProposals).toHaveBeenCalledTimes(1);
    expect(service.searchProposals).toHaveBeenCalledWith("c1");

    resolve({ clientId: "c1", clientName: "Cliente Alfa", searchedAt: "2026-11-12T10:00:00.000Z", newCount: 3 });

    expect(await screen.findByText("Búsqueda terminada: 3 propuestas nuevas para Cliente Alfa.")).toBeInTheDocument();
    expect(screen.getByText(SEARCH_DESCRIPTION)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Última búsqueda: 2026-11-12")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /Buscar propuestas/ })).not.toHaveClass("ant-btn-loading"));
  });

  it("TC-F1-41: si rechaza avisa con apiMessage y el botón vuelve a estar disponible", async () => {
    service.searchProposals.mockRejectedValue({ message: "prefijo técnico", apiMessage: "No se pudo completar la búsqueda. Intente de nuevo." });

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: /Buscar propuestas/ }));

    expect(await screen.findByText("No se pudo completar la búsqueda. Intente de nuevo.")).toBeInTheDocument();
    expect(screen.queryByText("prefijo técnico")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /Buscar propuestas/ })).not.toHaveClass("ant-btn-loading"));
    expect(screen.getByText("Última búsqueda: 2026-11-04")).toBeInTheDocument();
  });

  it("muestra «Sin búsquedas» cuando no hay fecha", () => {
    renderButton(null);

    expect(screen.getByText("Última búsqueda: Sin búsquedas")).toBeInTheDocument();
  });

  it("TC-F1-121: muestra «Simulado en el prototipo» junto al botón", () => {
    renderButton();

    expect(screen.getByText("Simulado en el prototipo")).toBeInTheDocument();
  });

  it("TC-F1-121: con una propuesta nueva el aviso va en singular y con la descripción de V4", async () => {
    service.searchProposals.mockResolvedValue({ clientId: "c1", clientName: "Cliente Alfa", searchedAt: "2026-11-12T10:00:00.000Z", newCount: 1 });

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: /Buscar propuestas/ }));

    expect(await screen.findByText("Búsqueda terminada: 1 propuesta nueva para Cliente Alfa.")).toBeInTheDocument();
    expect(screen.getByText(SEARCH_DESCRIPTION)).toBeInTheDocument();
  });

  it("TC-F1-121: el clic registra search_clicked con el cliente", async () => {
    service.searchProposals.mockResolvedValue({ clientId: "c1", clientName: "Cliente Alfa", searchedAt: "2026-11-12T10:00:00.000Z", newCount: 3 });

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: /Buscar propuestas/ }));

    expect(service.trackEvent).toHaveBeenCalledTimes(1);
    expect(service.trackEvent).toHaveBeenCalledWith("search_clicked", { clientId: "c1" });
    await screen.findByText(/Búsqueda terminada/);
  });

  it("TC-F1-121: pluralize da «1 propuesta» y «0 propuestas»", () => {
    expect(`1 ${pluralize(1, "propuesta", "propuestas")}`).toBe("1 propuesta");
    expect(`0 ${pluralize(0, "propuesta", "propuestas")}`).toBe("0 propuestas");
    expect(pluralize(2, "propuesta", "propuestas")).toBe("propuestas");
  });
});
