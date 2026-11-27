import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import Index from "views/radar-mp/Index.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({
  getMe: vi.fn(),
  getClients: vi.fn(),
  getRecommendations: vi.fn(),
  getCostEstimates: vi.fn(),
  getCostAssumptions: vi.fn(),
  saveCostAdjustment: vi.fn(),
  saveCostRating: vi.fn(),
}));

function renderIndex(search = "") {
  return render(
    <MemoryRouter initialEntries={[`/main/radar-mp${search}`]}>
      <Index />
    </MemoryRouter>,
  );
}

describe("Index", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    service.getClients.mockResolvedValue([]);
  });

  it("TC-F1-20: con role null muestra «sin acceso» y no llama a getClients", async () => {
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: null });

    renderIndex();

    expect(await screen.findByText("No tiene acceso a este módulo")).toBeInTheDocument();
    expect(service.getClients).not.toHaveBeenCalled();
    expect(service.getRecommendations).not.toHaveBeenCalled();
  });

  it("TC-F1-20: llama primero a getMe y solo después a getClients", async () => {
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });

    renderIndex();

    expect(await screen.findByText("Todavía no hay clientes con propuestas.")).toBeInTheDocument();
    expect(service.getMe.mock.invocationCallOrder[0]).toBeLessThan(service.getClients.mock.invocationCallOrder[0]);
  });

  it("muestra Spin mientras getMe no resuelve y no llama a otras funciones", () => {
    service.getMe.mockReturnValue(new Promise(() => {}));

    const { container } = renderIndex();

    expect(container.querySelector(".ant-spin")).toBeInTheDocument();
    expect(service.getClients).not.toHaveBeenCalled();
  });

  it("si getMe falla muestra el apiMessage y Reintentar vuelve a llamarlo", async () => {
    service.getMe.mockRejectedValue({ message: "texto técnico", apiMessage: "Mensaje en español." });

    renderIndex();

    expect(await screen.findByRole("alert")).toHaveTextContent("Mensaje en español.");
    expect(screen.queryByText("texto técnico")).not.toBeInTheDocument();
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });
    screen.getByRole("button", { name: "Reintentar" }).click();
    expect(await screen.findByText("Radar de mantenimiento preventivo")).toBeInTheDocument();
    expect(service.getMe).toHaveBeenCalledTimes(2);
  });

  it("la pestaña retirada ?tab=extraccion abre Mis clientes", async () => {
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });

    renderIndex("?tab=extraccion");
    expect(await screen.findByText("Todavía no hay clientes con propuestas.")).toBeInTheDocument();
  });

  it("muestra las tres pestañas de la versión 4", async () => {
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });

    renderIndex();
    await screen.findByText("Todavía no hay clientes con propuestas.");

    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    // Versión 4 (D-C15): Propuestas y Costo de no actuar se unen en «Propuestas y costo».
    expect(tabs).toEqual(["Mis clientes", "Propuestas y costo", "Resumen de la sesión"]);
  });

  it("con una pestaña desconocida abre Mis clientes", async () => {
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });

    renderIndex("?tab=otra");
    expect(await screen.findByText("Todavía no hay clientes con propuestas.")).toBeInTheDocument();
  });
});
