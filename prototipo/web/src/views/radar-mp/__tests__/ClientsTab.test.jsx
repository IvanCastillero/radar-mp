import React, { useState } from "react";
import { MemoryRouter, Route } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { DEFAULT_FILTERS } from "views/radar-mp/helpers.js";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";
import * as service from "api/services/radar-mp.service.js";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({ getClients: vi.fn(), trackEvent: vi.fn() }));

const CLIENTS = [
  { id: "c1", name: "Cliente Alfa", segment: "Value", country: "PA", recommendationCount: 5, highPriorityCount: 2, newCount: 3, pendingCount: 5, lastSearchAt: "2026-11-04T13:00:00.000Z" },
  { id: "c2", name: "Cliente Beta", segment: "Value", country: "CR", recommendationCount: 3, highPriorityCount: 1, newCount: 0, pendingCount: 3, lastSearchAt: null },
];

let currentLocation;

// Index guarda los filtros; aquí un contenedor mínimo hace lo mismo.
function Harness() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  return <ClientsTab filters={filters} onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />;
}

function renderTab() {
  return render(
    <MemoryRouter initialEntries={["/main/radar-mp"]}>
      <Harness />
      <Route path="*" render={({ location }) => { currentLocation = location; return null; }} />
    </MemoryRouter>,
  );
}

describe("ClientsTab", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("TC-F1-21: muestra las nueve columnas, Nuevas, Última búsqueda y el enlace lleva a ?tab=propuestas&client=c1", async () => {
    service.getClients.mockResolvedValue(CLIENTS);

    renderTab();

    await screen.findByText("Cliente Alfa");
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual([
      "Cliente", "País", "Segmento", "Propuestas", "Prioridad alta", "Nuevas", "Sin clasificar", "Última búsqueda", "Acción",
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

  describe("barra de búsqueda y filtros (5.5)", () => {
    const FIVE_FIELDS = [
      { id: "c4", name: "Cliente Delta", country: "PA" },
      { id: "c5", name: "Cliente Épsilon", country: "CR" },
      { id: "c6", name: "Cliente Zeta", country: "PA" },
    ].map((client) => ({ segment: "Value", recommendationCount: 1, highPriorityCount: 0, newCount: 0, pendingCount: 1, lastSearchAt: null, ...client }));
    const bodyRows = (container) => container.querySelectorAll(".ant-table-tbody tr.ant-table-row");

    it("TC-F1-174: la columna País, la búsqueda, el país, el vacío y Quitar filtros", async () => {
      service.getClients.mockResolvedValue(FIVE_FIELDS);
      const { container } = renderTab();
      await screen.findByText("Cliente Delta");

      expect(container.querySelector(".radar-mp-filter-bar")).toBeInTheDocument();
      const countries = Array.from(bodyRows(container)).map((row) => row.querySelectorAll("td")[1].textContent);
      expect(countries).toEqual(["Panamá", "Costa Rica", "Panamá"]);

      fireEvent.change(screen.getByLabelText("Buscar cliente"), { target: { value: "epsilon" } });
      expect(bodyRows(container)).toHaveLength(1);
      expect(screen.getByText("Cliente Épsilon")).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText("Buscar cliente"), { target: { value: "" } });
      await chooseOption(container.querySelector(".radar-mp-filter-bar"), "Panamá");
      expect(Array.from(bodyRows(container)).map((row) => row.querySelectorAll("td")[0].textContent)).toEqual(["Cliente Delta", "Cliente Zeta"]);

      fireEvent.change(screen.getByLabelText("Buscar cliente"), { target: { value: "zzz" } });
      expect(screen.getByText("Ningún cliente coincide con la búsqueda.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
      expect(bodyRows(container)).toHaveLength(3);
      expect(screen.getByLabelText("Buscar cliente")).toHaveValue("");
    });

    it("TC-F1-174: el Select de país ofrece solo los países con clientes", async () => {
      service.getClients.mockResolvedValue(FIVE_FIELDS);
      const { container } = renderTab();
      await screen.findByText("Cliente Delta");

      fireEvent.click(container.querySelector(".radar-mp-filter-bar .ant-select-selection"));
      const options = await screen.findAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual(["Todos los países", "Costa Rica", "Panamá"]);
    });

    it("TC-F1-174: con un conjunto sin países no aparece el Select; con 60 caracteres como máximo", async () => {
      service.getClients.mockResolvedValue(FIVE_FIELDS.map((client) => ({ ...client, country: null })));
      const { container } = renderTab();
      await screen.findByText("Cliente Delta");

      expect(container.querySelector(".radar-mp-filter-bar .ant-select")).toBeNull();
      expect(screen.queryByText("País", { selector: "label" })).toBeNull();
      expect(screen.getByLabelText("Buscar cliente")).toHaveAttribute("maxlength", "60");
      expect(screen.getByPlaceholderText("Nombre del cliente")).toBeInTheDocument();
      const countryCells = Array.from(bodyRows(container)).map((row) => row.querySelectorAll("td")[1].textContent);
      expect(countryCells).toEqual(["—", "—", "—"]);
    });

    it("TC-F1-177: escribir letra por letra registra un solo text, borrar registra empty y nunca va el texto", async () => {
      service.getClients.mockResolvedValue(FIVE_FIELDS);
      renderTab();
      await screen.findByText("Cliente Delta");
      const user = userEvent.setup();

      await user.type(screen.getByLabelText("Buscar cliente"), "del");
      expect(service.trackEvent.mock.calls).toEqual([["filter_changed", { tab: "clientes", filter: "name", value: "text" }]]);

      await user.clear(screen.getByLabelText("Buscar cliente"));
      expect(service.trackEvent.mock.calls[1]).toEqual(["filter_changed", { tab: "clientes", filter: "name", value: "empty" }]);
      expect(service.trackEvent).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(service.trackEvent.mock.calls)).not.toMatch(/"(d|de|del)"/);
    });

    it("TC-F1-177: elegir un país registra country con el código, y el mismo valor otra vez no registra nada", async () => {
      service.getClients.mockResolvedValue(FIVE_FIELDS);
      const { container } = renderTab();
      await screen.findByText("Cliente Delta");
      const bar = container.querySelector(".radar-mp-filter-bar");

      await chooseOption(bar, "Panamá");
      await chooseOption(bar, "Panamá");

      expect(service.trackEvent.mock.calls).toEqual([["filter_changed", { tab: "clientes", filter: "country", value: "PA" }]]);
    });
  });
});
