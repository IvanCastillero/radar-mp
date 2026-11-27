import React from "react";
import { MemoryRouter, Route } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({ getClients: vi.fn() }));

const CLIENTS = [
  { id: "c1", name: "Cliente Alfa", segment: "Value", recommendationCount: 5, highPriorityCount: 2, newCount: 3, pendingCount: 5, lastSearchAt: "2026-11-04T13:00:00.000Z" },
  { id: "c2", name: "Cliente Beta", segment: "Value", recommendationCount: 3, highPriorityCount: 1, newCount: 0, pendingCount: 3, lastSearchAt: null },
];

let currentLocation;

function renderTab() {
  return render(
    <MemoryRouter initialEntries={["/main/radar-mp"]}>
      <ClientsTab />
      <Route path="*" render={({ location }) => { currentLocation = location; return null; }} />
    </MemoryRouter>,
  );
}

describe("ClientsTab", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("TC-F1-21: muestra las ocho columnas, Nuevas, Última búsqueda y el enlace lleva a ?tab=propuestas&client=c1", async () => {
    service.getClients.mockResolvedValue(CLIENTS);

    renderTab();

    await screen.findByText("Cliente Alfa");
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual([
      "Cliente", "Segmento", "Propuestas", "Prioridad alta", "Nuevas", "Sin clasificar", "Última búsqueda", "Acción",
    ]);
    const links = screen.getAllByRole("link", { name: "Ver propuestas" });
    expect(links).toHaveLength(2);
    fireEvent.click(links[0]);
    expect(currentLocation.search).toBe("?tab=propuestas&client=c1");
    expect(screen.getByText("2026-11-04")).toBeInTheDocument();
    expect(screen.getByText("Sin búsquedas")).toBeInTheDocument();
  });

  it("TC-F1-25: Spin mientras la promesa no resuelve", () => {
    service.getClients.mockReturnValue(new Promise(() => {}));

    const { container } = renderTab();

    expect(container.querySelector(".ant-spin")).toBeInTheDocument();
    expect(screen.getByText("Cargando información...")).toBeInTheDocument();
  });

  it("TC-F1-25: mensaje vacío con lista vacía", async () => {
    service.getClients.mockResolvedValue([]);

    renderTab();

    expect(await screen.findByText("Todavía no hay clientes con propuestas.")).toBeInTheDocument();
  });

  it("TC-F1-25: error con role alert, apiMessage y Reintentar que vuelve a llamar al service", async () => {
    service.getClients.mockRejectedValueOnce({ message: "prefijo técnico", apiMessage: "No se pudo cargar la información. Intente de nuevo en unos minutos." });
    service.getClients.mockResolvedValue(CLIENTS);

    renderTab();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No se pudo cargar la información. Intente de nuevo en unos minutos.");
    expect(alert).not.toHaveTextContent("prefijo técnico");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Cliente Alfa")).toBeInTheDocument();
    expect(service.getClients).toHaveBeenCalledTimes(2);
  });
});
