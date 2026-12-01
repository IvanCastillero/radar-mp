import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../App.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";
import t9q7w3r5xn from "../../../../datasets/sdl/T9Q7W3R5XN.json";

const FILES = { T4K2Q8M1ZP: t4k2q8m1zp, T9Q7W3R5XN: t9q7w3r5xn };

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const match = /^\/data\/sdl\/([A-Z0-9]{10,12})\.json$/.exec(String(url));
    const body = match ? FILES[match[1]] : undefined;
    return { ok: body !== undefined, status: body === undefined ? 403 : 200, json: async () => body };
  }));
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl" });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recorrido con enlace por SDL", () => {
  it("TC-F1-105: «Ver propuestas», cambiar de cliente, el panel de ajuste, Resumen y Atrás conservan sdl", async () => {
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    render(<App />);

    const clientRow = (await screen.findByText("Cliente Delta")).closest("tr");
    fireEvent.click(within(clientRow).getByText("Ver propuestas"));
    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c1&sdl=T4K2Q8M1ZP"));
    await screen.findByText("Propuestas para Cliente Delta");

    // Cambiar de cliente.
    await chooseOption(document.querySelector(".radar-mp-toolbar"), "Cliente Zeta");
    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c3&sdl=T4K2Q8M1ZP"));
    await screen.findByText("Propuestas para Cliente Zeta");

    // Abrir y cerrar «Ajustar supuestos».
    fireEvent.click(screen.getAllByRole("button", { name: "Ajustar supuestos" })[0]);
    await waitFor(() => expect(window.location.search).toMatch(/^\?tab=propuestas&client=c3&rec=r\d+&sdl=T4K2Q8M1ZP$/));
    fireEvent.click(await screen.findByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c3&sdl=T4K2Q8M1ZP"));

    // Pasar a Resumen.
    fireEvent.click(screen.getByRole("tab", { name: "Resumen de la sesión" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=resumen&sdl=T4K2Q8M1ZP"));
  });

  it("TC-F1-105: «Atrás» vuelve con el código", async () => {
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    render(<App />);
    const links = await screen.findAllByRole("link", { name: "Ver propuestas" });
    fireEvent.click(links[0]);
    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c1&sdl=T4K2Q8M1ZP"));

    window.history.back();

    await waitFor(() => expect(window.location.search).toBe("?sdl=T4K2Q8M1ZP"));
    expect(await screen.findByText("Cliente Delta")).toBeInTheDocument();
  });

  it("TC-F1-104: sin código o con código desconocido la vista raíz muestra el enlace no válido y ninguna pestaña", async () => {
    window.history.pushState({}, "", "/main/radar-mp?sdl=ZZZZ9ZZZZ9");
    render(<App />);

    expect(await screen.findByText("Este enlace no es válido. Pide tu enlace a quien te invitó.")).toBeInTheDocument();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent(/Todos los datos de este sitio son ficticios/);
  });
});
