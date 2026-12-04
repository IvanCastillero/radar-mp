import fs from "node:fs";
import path from "node:path";
import React, { useState } from "react";
import { MemoryRouter, Route } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import CostAssumptionsDrawer from "components/radar-mp/cost/CostAssumptionsDrawer.jsx";
import ProposalsTab from "views/radar-mp/ProposalsTab.jsx";
import { DEFAULT_FILTERS } from "views/radar-mp/helpers.js";

vi.mock("api/services/radar-mp.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, saveCostAdjustment: vi.fn(actual.saveCostAdjustment) };
});

const FIELD_LABELS = [
  "Probabilidad de que ocurra la falla en 12 meses (%)",
  "Horas de caída (h)",
  "Costo por hora de caída del cliente (USD/h)",
  "Otros costos directos (USD)",
  "Horas extra de GBM (noches y fines de semana) (h)",
  "Tarifa de horas extra de GBM (USD/h)",
  "Horas para actuar (h)",
  "Tarifa de ejecución (USD/h)",
  "Equipo o licencia (USD)",
];
const DOWNTIME = "Horas de caída (h)";
const HOURLY_COST = "Costo por hora de caída del cliente (USD/h)";
const ACTION_HOURS = "Horas para actuar (h)";

async function loadRow(clientId, id) {
  const { recommendations } = await service.getCostEstimates(clientId);
  return recommendations.find((row) => row.id === id);
}

const input = (label, bound) => screen.getByLabelText(`${label} ${bound}`);

function typeValue(label, bound, value) {
  fireEvent.change(input(label, bound), { target: { value } });
}

// Texto de cada resultado (5.3): valor central, desglose, escenarios y, en la pérdida esperada, la línea de GBM.
const noActionCost = () => screen.getByTestId("drawer-no-action-cost").textContent;
const actionCost = () => screen.getByTestId("drawer-action-cost").textContent;
const R01_NO_ACTION = "≈ 1,500 USDProbabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 7,400 USDEscenario bajo: 160 USD · alto: 4,920 USDPara GBM: ≈ 120 USD esperados en horas extra";
const R01_ACTION = "≈ 3,200 USDEscenario bajo: 800 USD · alto: 5,800 USD";
// Horas de caída máximas en 6: central 20 × (5 × 800 + 1000) / 100 = 1000; alto 30 × (6 × 1200 + 2000) / 100 = 2760.
// Impacto central si ocurre: 5 × 800 + 1000 = 5000.
const R01_NO_ACTION_6H = "≈ 1,000 USDProbabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 5,000 USDEscenario bajo: 160 USD · alto: 2,760 USDPara GBM: ≈ 120 USD esperados en horas extra";

async function renderDrawer(clientId = "c1", id = "r01") {
  const row = await loadRow(clientId, id);
  const onClose = vi.fn();
  render(<CostAssumptionsDrawer row={row} onClose={onClose} />);
  return { row, onClose };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
});

// Index guarda los filtros; aquí un contenedor mínimo hace lo mismo.
function Harness() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  return <ProposalsTab filters={filters} onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />;
}

describe("CostAssumptionsDrawer", () => {
  it("TC-F1-76: muestra los nueve supuestos con su unidad, los valores efectivos, la ayuda y la nota", async () => {
    await renderDrawer();

    expect(screen.getByText("Ajustar supuestos")).toBeInTheDocument();
    const labels = Array.from(document.querySelectorAll(".radar-mp-cost-form__row .ant-form-item-label"))
      .map((label) => label.textContent);
    expect(labels).toEqual(FIELD_LABELS);
    expect(input(DOWNTIME, "Mínimo")).toHaveValue("4");
    expect(input(DOWNTIME, "Máximo")).toHaveValue("12");
    expect(input(HOURLY_COST, "Máximo")).toHaveValue("1200");
    expect(screen.getByText(/Horas que el equipo de GBM trabajaría fuera de horario para atender la falla/)).toBeInTheDocument();
    expect(screen.getByText(/Los ajustes valen solo para esta propuesta y solo durante la sesión/)).toBeInTheDocument();
    expect(Array.from(document.querySelectorAll(".radar-mp-cost-result dt")).map((dt) => dt.textContent))
      .toEqual(["Pérdida esperada si no se actúa (12 meses)", "Inversión para actuar", "Pérdida esperada ÷ inversión"]);
    expect(noActionCost()).toBe(R01_NO_ACTION);
    expect(actionCost()).toBe(R01_ACTION);
    expect(screen.queryByText("Actuar cuesta más")).toBeNull();
  });

  it("TC-F1-152: el resultado va en una sola columna y la celda de costo puede partirse (5.4)", async () => {
    await renderDrawer();

    const result = document.querySelector(".radar-mp-cost-result");
    expect(result).toHaveClass("radar-mp-cost-result--stacked");
    expect(Array.from(result.children).map((child) => child.tagName)).toEqual(["DT", "DD", "DT", "DD", "DT", "DD"]);

    // jsdom no calcula tamaños: se verifica la regla de la hoja de estilos (spec, sección 12.5).
    const css = fs.readFileSync(path.resolve(__dirname, "../../../views/radar-mp/radar-mp.css"), "utf8");
    const stacked = css.match(/\.radar-mp-cost-result--stacked\s*\{([^}]*)\}/);
    expect(stacked).not.toBeNull();
    expect(stacked[1]).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    const cellRules = [...css.matchAll(/\.radar-mp-cost-cell\s*\{([^}]*)\}/g)].map((match) => match[1]);
    const lastCell = cellRules[cellRules.length - 1];
    expect(lastCell).toMatch(/min-width:\s*0/);
    expect(lastCell).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("TC-F1-154: la proporción del panel es un dato neutro, sin veredicto (5.4)", async () => {
    const r02 = await loadRow("c1", "r02");
    const { unmount } = render(<CostAssumptionsDrawer row={r02} onClose={vi.fn()} />);

    expect(screen.getByTestId("drawer-ratio")).toHaveTextContent(/^1\.3/);
    expect(screen.getByTestId("drawer-ratio")).toHaveTextContent(
      "Por cada 1 USD de inversión, la pérdida esperada es de ≈ 1.3 USD. Si la falla ocurre, al cliente le costaría ≈ 3,500 USD. Es un dato para analizar, no una recomendación.",
    );
    expect(screen.queryByText(/cuesta más|Parecido/)).toBeNull();
    unmount();

    const r06 = await loadRow("c2", "r06");
    const second = render(<CostAssumptionsDrawer row={r06} onClose={vi.fn()} />);
    expect(screen.getByTestId("drawer-ratio")).toHaveTextContent("No se puede calcular: falta el costo por hora del cliente.");
    second.unmount();

    const free = { ...r02, assumptions: { ...r02.assumptions, actionHours: [0, 0], equipmentCost: [0, 0] } };
    render(<CostAssumptionsDrawer row={free} onClose={vi.fn()} />);
    expect(screen.getByTestId("drawer-ratio")).toHaveTextContent("No se puede calcular: la inversión es 0.");
  });

  it("TC-F1-148: el resultado usa los nombres de columna y cada campo tiene su ayuda (5.3)", async () => {
    await renderDrawer();

    expect(screen.getByTestId("drawer-no-action-cost")).toHaveTextContent("Probabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 7,400 USD");
    const helps = Array.from(document.querySelectorAll(".radar-mp-cost-form__row .ant-form-extra")).map((help) => help.textContent);
    expect(helps).toHaveLength(9);
    expect(helps[0]).toBe("Si no se actúa, qué tan probable es que en 12 meses pase lo que dice la frase de riesgo. Por ejemplo, 5 – 20 es entre 1 de cada 20 y 1 de cada 5.");
    expect(helps[2]).toMatch(/^Lo que le cuesta al cliente una hora sin servicio/);
    expect(helps[8]).toBe("Compras necesarias para hacer la propuesta: equipo, licencias o renovaciones.");
  });

  it("TC-F1-76: precarga el valor ya ajustado, no el de la tabla", async () => {
    const original = await loadRow("c1", "r01");
    await service.saveCostAdjustment("r01", { ...original.tableAssumptions, downtimeHours: [2, 8] });

    await renderDrawer();

    expect(input(DOWNTIME, "Mínimo")).toHaveValue("2");
    expect(input(DOWNTIME, "Máximo")).toHaveValue("8");
  });

  it("TC-F1-77: recalcula en menos de 1 segundo sin llamar al service", async () => {
    await renderDrawer();

    const start = performance.now();
    typeValue(DOWNTIME, "Máximo", "6");
    await waitFor(() => expect(noActionCost()).toBe(R01_NO_ACTION_6H));
    expect(performance.now() - start).toBeLessThan(1000);
    expect(service.saveCostAdjustment).not.toHaveBeenCalled();
  });

  it("TC-F1-78: un valor no válido muestra su mensaje y no se aplica", async () => {
    await renderDrawer();

    typeValue(ACTION_HOURS, "Mínimo", "50");
    expect(await screen.findByText("El mínimo no puede ser mayor que el máximo.")).toBeInTheDocument();
    expect(actionCost()).toBe(R01_ACTION);

    typeValue("Probabilidad de que ocurra la falla en 12 meses (%)", "Máximo", "150");
    expect(await screen.findByText("La probabilidad debe estar entre 0 y 100%.")).toBeInTheDocument();
    expect(noActionCost()).toBe(R01_NO_ACTION);
  });

  it("TC-F1-78: un campo vacío pide el mínimo y el máximo", async () => {
    await renderDrawer();

    typeValue(DOWNTIME, "Mínimo", "");

    expect(await screen.findByText("Escriba el mínimo y el máximo.")).toBeInTheDocument();
    expect(noActionCost()).toBe(R01_NO_ACTION);
  });

  it("TC-F1-79: marca los campos ajustados y los restablece a la tabla", async () => {
    await renderDrawer();
    expect(screen.queryByText("Ajustado")).toBeNull();

    typeValue(DOWNTIME, "Máximo", "6");
    typeValue("Equipo o licencia (USD)", "Máximo", "1000");
    await waitFor(() => expect(screen.getAllByText("Ajustado")).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: "Restablecer valores de la tabla" }));

    await waitFor(() => expect(screen.queryByText("Ajustado")).toBeNull());
    expect(input(DOWNTIME, "Máximo")).toHaveValue("12");
    expect(noActionCost()).toBe(R01_NO_ACTION);
    expect(actionCost()).toBe(R01_ACTION);
  });

  it("TC-F1-79: completar el costo por hora que falta incluye el costo del cliente", async () => {
    await renderDrawer("c2", "r06");
    expect(noActionCost()).toBe("Falta el costo por hora del clienteProbabilidad de que ocurra: ≈ 20 %Para GBM: ≈ 120 USD esperados en horas extra");

    typeValue(HOURLY_COST, "Mínimo", "100");
    typeValue(HOURLY_COST, "Máximo", "100");

    // Cliente: 10 × 4 × 100 / 100 = 40; central 20 × (8 × 100 + 1000) / 100 = 360; alto 30 × (12 × 100 + 2000) / 100 = 960.
    // Impacto central si ocurre: 8 × 100 + 1000 = 1800.
    await waitFor(() => expect(noActionCost()).toBe("≈ 360 USDProbabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 1,800 USDEscenario bajo: 40 USD · alto: 960 USDPara GBM: ≈ 120 USD esperados en horas extra"));
    expect(screen.getAllByText("Ajustado")).toHaveLength(1);
  });
});

describe("ProposalsTab con el panel de ajuste", () => {
  let currentSearch = "";

  function renderTab(search) {
    return render(
      <MemoryRouter initialEntries={[`/main/radar-mp${search}`]}>
        <Harness />
        <Route
          render={({ location }) => {
            currentSearch = location.search;
            return null;
          }}
        />
      </MemoryRouter>,
    );
  }

  it("TC-F1-80: Cerrar guarda los últimos valores válidos, no el inválido escrito al final", async () => {
    const { container } = renderTab("?tab=propuestas&client=c1&rec=r01");
    await screen.findByText("Ajustar supuestos", { selector: ".ant-drawer-title" });

    typeValue(DOWNTIME, "Máximo", "6");
    await waitFor(() => expect(noActionCost()).toBe(R01_NO_ACTION_6H));
    typeValue(ACTION_HOURS, "Mínimo", "50");
    await screen.findByText("El mínimo no puede ser mayor que el máximo.");

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    await waitFor(() => expect(service.saveCostAdjustment).toHaveBeenCalledTimes(1));
    const [id, saved] = service.saveCostAdjustment.mock.calls[0];
    expect(id).toBe("r01");
    expect(saved.downtimeHours).toEqual([4, 6]);
    expect(saved.actionHours).toEqual([16, 40]);
    expect(currentSearch).toBe("?tab=propuestas&client=c1");

    const row = within(container.querySelector(".ant-table-tbody"));
    expect(await row.findByText("Ajustada")).toBeInTheDocument();
    expect(row.getByText("Escenario bajo: 160 USD · alto: 2,760 USD")).toBeInTheDocument();
  });

  it("TC-F1-80: si el service rechaza, avisa y la fila conserva sus montos", async () => {
    service.saveCostAdjustment.mockRejectedValueOnce({ apiMessage: "Los supuestos no son válidos." });
    const { container } = renderTab("?tab=propuestas&client=c1&rec=r01");
    await screen.findByText("Ajustar supuestos", { selector: ".ant-drawer-title" });

    typeValue(DOWNTIME, "Máximo", "6");
    await waitFor(() => expect(noActionCost()).toBe(R01_NO_ACTION_6H));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(await screen.findByText("Los supuestos no son válidos.")).toBeInTheDocument();
    const row = within(container.querySelector(".ant-table-tbody"));
    expect(row.getByText("Escenario bajo: 160 USD · alto: 4,920 USD")).toBeInTheDocument();
    expect(row.queryByText("Ajustada")).toBeNull();
  });

  it("TC-F1-80: cerrar sin cambios no llama al service", async () => {
    renderTab("?tab=propuestas&client=c1&rec=r01");
    await screen.findByText("Ajustar supuestos", { selector: ".ant-drawer-title" });

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    await waitFor(() => expect(currentSearch).toBe("?tab=propuestas&client=c1"));
    expect(service.saveCostAdjustment).not.toHaveBeenCalled();
  });

  it("TC-F1-80: un rec que no existe no abre el panel", async () => {
    renderTab("?tab=propuestas&client=c1&rec=zzz");
    await screen.findByText("Propuestas para Cliente Alfa");

    expect(screen.queryByText("Ajustar supuestos", { selector: ".ant-drawer-title" })).toBeNull();
  });
});
