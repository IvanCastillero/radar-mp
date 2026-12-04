import React, { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";
import { DEFAULT_FILTERS } from "views/radar-mp/helpers.js";

vi.mock("api/services/radar-mp.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getServices: vi.fn(actual.getServices), trackEvent: vi.fn(actual.trackEvent) };
});

// Index guarda los filtros; aquí un contenedor mínimo hace lo mismo.
function Harness() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  return <ClientsTab filters={filters} onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />;
}

async function openDrawerOf(clientName) {
  render(<MemoryRouter initialEntries={["/main/radar-mp?tab=clientes"]}><Harness /></MemoryRouter>);
  const row = (await screen.findByRole("link", { name: clientName })).closest("tr");
  const button = within(row).getByRole("button", { name: "Estado de los servicios" });
  button.focus();
  fireEvent.click(button);
  return button;
}

// antd 3 no asigna role="dialog" al Drawer; se busca por su clase.
const dialog = () => document.querySelector(".ant-drawer-content");

beforeEach(() => {
  vi.clearAllMocks();
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
});

describe("ServicesDrawer", () => {
  it("TC-F1-191: abre el panel con título, subtítulo, columnas y la lectura que manda en cada servicio", async () => {
    await openDrawerOf("Cliente Alfa");

    expect(await screen.findByText("Estado de los servicios: Cliente Alfa")).toBeInTheDocument();
    expect(screen.getByText(/Versión de cada producto contratado según el informe de MP o la bitácora\. Si la bitácora es más reciente que el MP, se muestra la de la bitácora\./)).toBeInTheDocument();
    const panel = within(dialog());
    await panel.findByText("AIX 7.3 TL2");
    expect(panel.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Producto", "Versión actual", "Última actualización", "Fuente",
    ]);
    const power = panel.getByText("Servidores Power").closest("tr");
    expect(within(power).getByText("AIX 7.3 TL2")).toBeInTheDocument();
    expect(within(power).getByText("2026-10-20")).toBeInTheDocument();
    expect(within(power).getByText("CR del 2026-10-20 en la bitácora (CR-10482)")).toBeInTheDocument();
    const apps = panel.getByText("Servidor de aplicaciones").closest("tr");
    expect(within(apps).getByText("9.0.5.12")).toBeInTheDocument();
    expect(within(apps).getByText("MP de septiembre de 2026 (MP-A-2026-09)")).toBeInTheDocument();
  });

  it("TC-F1-191: es de solo lectura y no usa paginación", async () => {
    await openDrawerOf("Cliente Alfa");

    await within(dialog()).findByText("Respaldos");
    expect(dialog().querySelector(".ant-pagination")).toBeNull();
    expect(within(dialog()).queryByRole("textbox")).toBeNull();
  });

  it("TC-F1-191: un cliente con services vacío muestra el texto vacío", async () => {
    await openDrawerOf("Cliente Gamma");

    expect(await within(dialog()).findByText("No hay datos de los servicios de este cliente.")).toBeInTheDocument();
  });

  it("TC-F1-191: mientras carga muestra el Spin de siempre", async () => {
    service.getServices.mockReturnValueOnce(new Promise(() => {}));

    await openDrawerOf("Cliente Alfa");

    expect(await within(dialog()).findByText("Cargando información...")).toBeInTheDocument();
  });

  it("TC-F1-191: si getServices falla muestra LoadError y Reintentar lo vuelve a pedir", async () => {
    service.getServices.mockRejectedValueOnce(Object.assign(new Error("interno"), { apiMessage: "No se pudo cargar el estado." }));

    await openDrawerOf("Cliente Alfa");

    expect(await within(dialog()).findByText("No se pudo cargar el estado.")).toBeInTheDocument();
    expect(screen.queryByText("interno")).toBeNull();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Reintentar" }));

    expect(await within(dialog()).findByText("AIX 7.3 TL2")).toBeInTheDocument();
    expect(service.getServices).toHaveBeenCalledTimes(2);
    expect(service.getServices).toHaveBeenLastCalledWith("c1");
  });

  it("TC-F1-191: registra services_opened con el clientId al abrir, una sola vez", async () => {
    await openDrawerOf("Cliente Alfa");
    await within(dialog()).findByText("AIX 7.3 TL2");

    const calls = service.trackEvent.mock.calls.filter(([type]) => type === "services_opened");
    expect(calls).toEqual([["services_opened", { clientId: "c1" }]]);
  });

  it("TC-F1-191: Esc cierra el panel y el foco vuelve al botón que lo abrió", async () => {
    const button = await openDrawerOf("Cliente Alfa");
    await within(dialog()).findByText("AIX 7.3 TL2");

    fireEvent.keyDown(dialog(), { key: "Escape", keyCode: 27, which: 27 });

    await waitFor(() => expect(document.querySelector(".ant-drawer-open")).toBeNull());
    expect(button).toHaveFocus();
  });

  it("TC-F1-191: el botón de cierre y el clic fuera también cierran", async () => {
    await openDrawerOf("Cliente Alfa");
    await within(dialog()).findByText("AIX 7.3 TL2");
    fireEvent.click(document.querySelector(".ant-drawer-close"));
    await waitFor(() => expect(document.querySelector(".ant-drawer-open")).toBeNull());

    fireEvent.click(screen.getAllByRole("button", { name: "Estado de los servicios" })[0]);
    await within(dialog()).findByText("AIX 7.3 TL2");
    fireEvent.click(document.querySelector(".ant-drawer-mask"));
    await waitFor(() => expect(document.querySelector(".ant-drawer-open")).toBeNull());
  });
});
