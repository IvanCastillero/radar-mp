import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../App.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import { FAKE_API_URL, createFakeBackend } from "api/services/__tests__/fake-backend.js";
import t4k2q8m1zp from "../../../../datasets/sdl/T4K2Q8M1ZP.json";

// T4K2Q8M1ZP.json trae r01 y r02 en el cliente c1 (Cliente Delta), así que se usan esas dos propuestas.
const textOf = (id) => t4k2q8m1zp.recommendations.find((item) => item.id === id).text;
const tableRow = (text) => screen.getByText(text).closest("tr");
const questions = (text) => tableRow(text).querySelectorAll(".radar-mp-evaluation__question");

function startVisit() {
  // Una carga de página nueva: estado en memoria y visitId reiniciados.
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "sdl", search: "?sdl=T4K2Q8M1ZP" });
}

let backend;

beforeEach(() => {
  vi.stubEnv("VITE_RADAR_API_URL", FAKE_API_URL);
  backend = createFakeBackend({ datasets: { T4K2Q8M1ZP: t4k2q8m1zp } });
  vi.stubGlobal("fetch", backend.fetch);
  startVisit();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("recorrido con backend simulado", () => {
  it("TC-F1-124: las respuestas sobreviven a una nueva visita y los eventos distinguen las dos visitas", async () => {
    window.history.pushState({}, "", "/main/radar-mp?tab=propuestas&client=c1&sdl=T4K2Q8M1ZP");
    const first = render(<App />);
    await screen.findByText("Propuestas para Cliente Delta");

    await chooseOption(questions(textOf("r01"))[0], "Llevar al cliente");
    await screen.findByText("Clasificación guardada.");
    await chooseOption(questions(textOf("r02"))[1], "Creíble y lo usaría");
    await screen.findByText("Calificación guardada.");
    expect(backend.answers.T4K2Q8M1ZP.classifications.r01).toEqual({ classification: "toClient", reason: null });
    expect(backend.answers.T4K2Q8M1ZP.costRatings.r02).toEqual({ rating: "credibleWouldUse", reason: null });

    first.unmount();
    startVisit();
    render(<App />);
    await screen.findByText("Propuestas para Cliente Delta");

    expect(questions(textOf("r01"))[0]).toHaveTextContent("Llevar al cliente");
    expect(questions(textOf("r02"))[1]).toHaveTextContent("Creíble y lo usaría");

    fireEvent.click(screen.getByRole("tab", { name: "Resumen de la sesión" }));
    const summary = (await screen.findByText("Resumen de la sesión", { selector: "h2" })).closest("section");
    expect(within(summary).getByText("1 de 5")).toBeInTheDocument();
    const costSection = (await screen.findByText("Calculadora del costo de no actuar")).closest("section");
    expect(await within(costSection).findByText("1 de 2")).toBeInTheDocument();
    // Con backend no hay exportaciones.
    expect(screen.queryByRole("button", { name: /Exportar/ })).not.toBeInTheDocument();

    const opened = backend.events.filter((event) => event.type === "site_opened");
    expect(opened).toHaveLength(2);
    expect(opened[0].visitId).not.toBe(opened[1].visitId);
    expect(backend.events.map((event) => event.type)).toEqual(expect.arrayContaining([
      "client_opened", "classification_saved", "cost_rated", "tab_changed",
    ]));
  });

  it("TC-F1-124: si la lectura inicial falla se ve el error con Reintentar, y al reintentar carga", async () => {
    backend.failWith = "status";
    backend.failOnly = (call) => call.method === "GET";
    window.history.pushState({}, "", "/main/radar-mp?sdl=T4K2Q8M1ZP");
    render(<App />);

    expect(await screen.findByText("No se pudo cargar la información. Intente de nuevo en unos minutos.")).toBeInTheDocument();
    backend.failWith = null;
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Cliente Delta")).toBeInTheDocument();
    await waitFor(() => expect(backend.events.filter((event) => event.type === "site_opened")).toHaveLength(1));
  });
});
