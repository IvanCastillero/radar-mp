import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../App.jsx";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

const SRC_DIR = path.resolve(__dirname, "../../..");

const R01_TEXT = "Actualizar el sistema operativo";
const R02_TEXT = "Ampliar el espacio del volumen";

function listFiles(dir, { tests }) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") {
        return [];
      }
      if (entry.name === "__tests__") {
        return tests ? listFiles(fullPath, { tests }) : [];
      }
      return listFiles(fullPath, { tests });
    }
    return tests && !fullPath.includes(`${path.sep}__tests__${path.sep}`) ? [] : [fullPath];
  });
}

function tableRow(text) {
  return within(document.querySelector(".ant-table-tbody")).getByText(text, { exact: false }).closest("tr");
}

function readBlob(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
  window.history.pushState({}, "", "/main/radar-mp");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("recorrido de la calculadora", () => {
  it("TC-F1-87: desde Mis clientes ajusta r01, la fila queda «Ajustada» y Atrás no reabre el panel", async () => {
    render(<App />);
    const clientRow = (await screen.findByText("Cliente Alfa")).closest("tr");
    fireEvent.click(within(clientRow).getByText("Ver propuestas"));
    await screen.findByText("Propuestas para Cliente Alfa");
    expect(window.location.search).toBe("?tab=propuestas&client=c1");

    fireEvent.click(within(tableRow(R01_TEXT)).getByRole("button", { name: "Ajustar supuestos" }));

    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c1&rec=r01"));
    fireEvent.change(await screen.findByLabelText("Horas de caída (h) Máximo"), { target: { value: "6" } });
    await waitFor(() => expect(screen.getByTestId("drawer-no-action-cost")).toHaveTextContent("Escenario bajo: 160 USD · alto: 2,760 USD"));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    await waitFor(() => expect(window.location.search).toBe("?tab=propuestas&client=c1"));
    const row = within(tableRow(R01_TEXT));
    expect(await row.findByText("Ajustada")).toBeInTheDocument();
    expect(row.getByText("≈ 1,000 USD")).toBeInTheDocument();

    window.history.back();
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(await screen.findByText("Clientes con mantenimiento preventivo asignados a usted.")).toBeInTheDocument();
    expect(screen.queryByText("Ajustar supuestos", { selector: ".ant-drawer-title" })).toBeNull();
  });

  it("TC-F1-88: las dos preguntas llegan cada una a su resumen y la exportación lleva las calificaciones", async () => {
    window.history.pushState({}, "", "/main/radar-mp?tab=propuestas&client=c1");
    render(<App />);
    await screen.findByText("Propuestas para Cliente Alfa");

    const questions = (text) => tableRow(text).querySelectorAll(".radar-mp-evaluation__question");
    await chooseOption(questions(R01_TEXT)[0], "Llevar al cliente");
    await screen.findByText("Clasificación guardada.");
    await chooseOption(questions(R01_TEXT)[1], "Creíble y lo usaría");
    await screen.findByText("Calificación guardada.");
    await chooseOption(questions(R02_TEXT)[1], "No creíble");
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "La probabilidad es muy alta" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(questions(R02_TEXT)[1].querySelector(".ant-select-selection-selected-value"))
      .toHaveTextContent("No creíble"));
    expect(questions(R01_TEXT)[0]).toHaveTextContent("Llevar al cliente");

    fireEvent.click(screen.getByRole("tab", { name: "Resumen de la sesión" }));
    const section = within(await screen.findByText("Calculadora del costo de no actuar").then((title) => title.closest("section")));
    expect(await section.findByText("2 de 2")).toBeInTheDocument();
    expect(section.getAllByText("1 (50%)")).toHaveLength(2);
    // El resumen del v2 cuenta la clasificación de r01 entre las 5 propuestas de Cliente Alfa.
    expect(await screen.findByText("1 de 5")).toBeInTheDocument();

    let exported;
    URL.createObjectURL = vi.fn((blob) => {
      exported = blob;
      return "blob:prueba";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Exportar calificaciones del costo" }));

    await waitFor(() => expect(exported).toBeDefined());
    const details = (await readBlob(exported)).split("\r\n").filter((line) => line.startsWith('"detail"'));
    expect(details).toHaveLength(2);
    expect(details[0]).toContain('"r02"');
    expect(details[0]).toContain('"La probabilidad es muy alta"');
    expect(details[1]).toContain('"r01"');
  });

  it("TC-F1-89: el filtro y el aviso del costo por hora funcionan en otros clientes", async () => {
    window.history.pushState({}, "", "/main/radar-mp?tab=propuestas&client=c2");
    render(<App />);
    await screen.findByText("Propuestas para Cliente Beta");

    fireEvent.click(screen.getByRole("checkbox", { name: "Solo prioridad alta" }));
    expect(document.querySelectorAll(".ant-table-tbody tr.ant-table-row")).toHaveLength(1);
    // En la pérdida esperada (la columna «Balance» salió en la 5.4).
    expect(within(tableRow("Migrar la plataforma")).getAllByText("Falta el costo por hora del cliente")).toHaveLength(1);

    await chooseOption(document.querySelector(".radar-mp-toolbar"), "Cliente Gamma");
    await screen.findByText("Propuestas para Cliente Gamma");
    // El filtro sigue marcado al cambiar de cliente.
    expect(screen.getByRole("checkbox", { name: "Solo prioridad alta" })).toBeChecked();
    expect(screen.getByText("Este cliente no tiene propuestas de prioridad alta.")).toBeInTheDocument();
  });

  it("TC-F1-92: ?tab=costo abre «Propuestas y costo» sin cambiar la URL, y solo hay tres pestañas", async () => {
    window.history.pushState({}, "", "/main/radar-mp?tab=costo&client=c1");
    render(<App />);

    expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
    expect(window.location.search).toBe("?tab=costo&client=c1");
    expect(screen.getByRole("tab", { name: "Propuestas y costo", selected: true })).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent))
      .toEqual(["Mis clientes", "Propuestas y costo", "Resumen de la sesión"]);
    expect(screen.queryByRole("tab", { name: "Propuestas" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Costo de no actuar" })).toBeNull();
  });

  it("TC-F1-92: ?tab=propuestas sin cliente abre el primero por nombre", async () => {
    window.history.pushState({}, "", "/main/radar-mp?tab=propuestas");
    render(<App />);

    expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
  });

  it("TC-F1-90: los componentes no leen datos simulados ni insertan HTML, y el cálculo no importa nada", () => {
    const files = [
      ...listFiles(path.join(SRC_DIR, "views/radar-mp"), { tests: false }),
      ...listFiles(path.join(SRC_DIR, "components/radar-mp"), { tests: false }),
    ];
    // El nombre de la propiedad se arma por partes para que el revisor estático no lo confunda con un uso real.
    const unsafeHtmlProp = ["dangerously", "Set", "Inner", "HTML"].join("");

    expect(files.some((file) => file.includes(`${path.sep}cost${path.sep}`))).toBe(true);
    files.forEach((file) => {
      const content = fs.readFileSync(file, "utf8");
      expect(content, file).not.toContain(unsafeHtmlProp);
      expect(content, file).not.toContain("mock-store");
      expect(content, file).not.toContain("fixtures/");
    });
    listFiles(path.join(SRC_DIR, "components/radar-mp/cost"), { tests: false }).forEach((file) => {
      expect(fs.readFileSync(file, "utf8"), file).not.toContain("api/services");
    });
    const calculator = fs.readFileSync(path.join(SRC_DIR, "helpers/radar-mp/calculate-cost.js"), "utf8");
    expect(calculator).not.toMatch(/^\s*import\s/m);
  });

});
