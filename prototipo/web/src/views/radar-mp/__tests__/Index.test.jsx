import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import Index from "views/radar-mp/Index.jsx";

vi.mock("api/services/radar-mp.service.js", () => ({
  isBackendEnabled: vi.fn(() => false),
  trackEvent: vi.fn(),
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

  describe("enlace no válido", () => {
    const INVALID_TEXT = "Este enlace no es válido. Pide tu enlace a quien te invitó.";

    beforeEach(() => {
      service.getMe.mockResolvedValue({ displayName: null, role: null, sdlCode: null, linkStatus: "invalid" });
      service.trackEvent = vi.fn();
    });

    it("TC-F1-104: muestra el texto exacto, la franja y ninguna pestaña", async () => {
      renderIndex("?sdl=ZZZZ9ZZZZ9");

      expect(await screen.findByText(INVALID_TEXT)).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(/Todos los datos de este sitio son ficticios/);
      expect(screen.queryAllByRole("tab")).toHaveLength(0);
      expect(screen.queryByText("No tiene acceso a este módulo")).not.toBeInTheDocument();
    });

    it("TC-F1-104: no llama a getClients, getRecommendations, getCostEstimates ni trackEvent", async () => {
      renderIndex("?tab=propuestas&sdl=ZZZZ9ZZZZ9");

      await screen.findByText(INVALID_TEXT);
      expect(service.getClients).not.toHaveBeenCalled();
      expect(service.getRecommendations).not.toHaveBeenCalled();
      expect(service.getCostEstimates).not.toHaveBeenCalled();
      expect(service.trackEvent).not.toHaveBeenCalled();
    });

    it("TC-F1-100: la franja aparece con linkStatus invalid", async () => {
      renderIndex();

      await screen.findByText(INVALID_TEXT);
      expect(screen.getAllByRole("status")[0]).toHaveTextContent(/Todos los datos de este sitio son ficticios/);
    });
  });

  describe("franja de datos ficticios", () => {
    const BANNER_TEXT = /Todos los datos de este sitio son ficticios/;

    it("TC-F1-100: aparece con getMe pendiente", () => {
      service.getMe.mockReturnValue(new Promise(() => {}));

      renderIndex();

      expect(screen.getByRole("status")).toHaveTextContent(BANNER_TEXT);
    });

    it("TC-F1-100: aparece con role null (sin acceso)", async () => {
      service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: null });

      renderIndex();

      await screen.findByText("No tiene acceso a este módulo");
      expect(screen.getByRole("status")).toHaveTextContent(BANNER_TEXT);
    });

    it("TC-F1-100: aparece con un error de carga", async () => {
      service.getMe.mockRejectedValue(new Error("falla"));

      renderIndex();

      await screen.findByText("Reintentar");
      expect(screen.getByRole("status")).toHaveTextContent(BANNER_TEXT);
    });

    it.each(["clients", "proposals", "summary"])("TC-F1-100: aparece en la pestaña %s", async (tab) => {
      service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });
      service.getRecommendations.mockResolvedValue([]);

      renderIndex(`?tab=${tab}`);

      await screen.findAllByRole("tab");
      expect(screen.getAllByRole("status")[0]).toHaveTextContent(BANNER_TEXT);
    });

    it("TC-F1-100: el encabezado dice «Prototipo» y no «datos de ejemplo»", () => {
      service.getMe.mockReturnValue(new Promise(() => {}));

      renderIndex();

      expect(screen.getByText("Prototipo")).toBeInTheDocument();
      expect(screen.queryByText(/datos de ejemplo/)).toBeNull();
    });
  });
});
