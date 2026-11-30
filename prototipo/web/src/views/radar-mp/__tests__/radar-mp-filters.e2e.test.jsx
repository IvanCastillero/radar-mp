import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../App.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const found = String(url) === "/data/sdl/T4K2Q8M1ZP.json";
    return { ok: found, status: found ? 200 : 403, json: async () => (found ? t4k2q8m1zp : undefined) };
  }));
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl" });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const bodyRows = () => document.querySelectorAll(".ant-table-tbody tr.ant-table-row");
const goToTab = (name) => fireEvent.click(screen.getByRole("tab", { name }));
const selectedText = (selector) => document.querySelector(`${selector} .ant-select-selection-selected-value`).textContent;

describe("filtros de las pestañas (5.5)", () => {
  it("TC-F1-176: los filtros siguen puestos al cambiar de pestaña y de cliente, no van en la URL y no sobreviven al montar de nuevo", async () => {
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    const first = render(<App />);
    await screen.findByText("Cliente Delta");

    await chooseOption(document.querySelector(".radar-mp-filter-bar"), "Panamá");
    expect(bodyRows()).toHaveLength(2);

    goToTab("Propuestas y costo");
    await screen.findByText("Propuestas para Cliente Delta");
    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));
    await chooseOption(document.querySelector(".radar-mp-filter-field--sort"), "Menos recientes primero");
    await chooseOption(document.querySelector(".radar-mp-filter-field--client"), "Cliente Zeta");
    await screen.findByText("Propuestas para Cliente Zeta");
    expect(screen.getByRole("radio", { name: "Alta" })).toBeChecked();

    goToTab("Mis clientes");
    await screen.findByText("Cliente Delta");
    expect(selectedText(".radar-mp-filter-bar")).toBe("Panamá");
    expect(bodyRows()).toHaveLength(2);

    goToTab("Propuestas y costo");
    await screen.findByText(/^Propuestas para /);
    expect(screen.getByRole("radio", { name: "Alta" })).toBeChecked();
    expect(selectedText(".radar-mp-filter-field--sort")).toBe("Menos recientes primero");
    expect(window.location.search).not.toMatch(/name|country|priority|sort=/);

    first.unmount();
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    render(<App />);
    await screen.findByText("Cliente Delta");
    expect(bodyRows()).toHaveLength(3);
    goToTab("Propuestas y costo");
    await screen.findByText(/^Propuestas para /);
    await waitFor(() => expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked());
    expect(selectedText(".radar-mp-filter-field--sort")).toBe("Por prioridad");
  });

  it("TC-F1-176: la búsqueda por nombre escrita en «Mis clientes» no entra a la URL", async () => {
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    render(<App />);
    await screen.findByText("Cliente Delta");

    fireEvent.change(screen.getByLabelText("Buscar cliente"), { target: { value: "epsilon" } });

    expect(bodyRows()).toHaveLength(1);
    goToTab("Propuestas y costo");
    await screen.findByText(/^Propuestas para /);
    goToTab("Mis clientes");
    await screen.findByLabelText("Buscar cliente");
    expect(screen.getByLabelText("Buscar cliente")).toHaveValue("epsilon");
    expect(window.location.search).not.toMatch(/epsilon|name=/);
  });
});
