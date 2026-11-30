import React from "react";
import { MemoryRouter, Route } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import ProposalsTab from "views/radar-mp/ProposalsTab.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

// El service real (con latencia 0) envuelto en espías: las filas tienen la forma real y se
// puede contar cuántas veces se llama cada función.
vi.mock("api/services/radar-mp.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getClients: vi.fn(actual.getClients),
    getRecommendations: vi.fn(actual.getRecommendations),
    getCostEstimates: vi.fn(actual.getCostEstimates),
    getCostAssumptions: vi.fn(actual.getCostAssumptions),
    saveClassification: vi.fn(actual.saveClassification),
    saveCostRating: vi.fn(actual.saveCostRating),
  };
});

let currentSearch = "";

function renderTab(search = "?tab=propuestas&client=c1") {
  return render(
    <MemoryRouter initialEntries={[`/main/radar-mp${search}`]}>
      <ProposalsTab />
      <Route
        render={({ location }) => {
          currentSearch = location.search;
          return null;
        }}
      />
    </MemoryRouter>,
  );
}

const cloneDemo = () => JSON.parse(JSON.stringify(demo));
const tableRows = (container) => container.querySelectorAll(".ant-table-tbody tr.ant-table-row");

function rowOf(container, text) {
  const cell = within(container.querySelector(".ant-table-tbody")).getByText(text, { exact: false });
  return cell.closest("tr");
}

// Celdas de una fila en el orden de las columnas.
const cellsOf = (row) => Array.from(row.querySelectorAll("td"));

const R01_TEXT = "Actualizar el sistema operativo";
const R02_TEXT = "Ampliar el espacio del volumen";
const R05_TEXT = "Documentar el procedimiento de reinicio";
const R06_TEXT = "Migrar la plataforma de virtualización";

async function renderAlfa(search) {
  const view = renderTab(search);
  await screen.findByText("Propuestas para Cliente Alfa");
  return view;
}

beforeEach(() => {
  vi.clearAllMocks();
  resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
});

describe("ProposalsTab: propuesta, búsqueda y criterio", () => {
  it("TC-F1-22: posición, prioridad y razón, «Nueva» solo en isNew y fuentes en texto pequeño", async () => {
    const { container } = await renderAlfa();

    // r02 tiene más fuentes y va primero (CA-08 de F01).
    const first = within(tableRows(container)[0]);
    expect(first.getByText("#1")).toBeInTheDocument();
    expect(first.getByText(R02_TEXT, { exact: false })).toBeInTheDocument();
    expect(first.queryByText("Nueva")).toBeNull();

    const r01 = within(rowOf(container, R01_TEXT));
    expect(r01.getByText("#2")).toBeInTheDocument();
    expect(r01.getByText("Alta")).toHaveClass("radar-mp-tag--high");
    expect(r01.getByText("Producto fuera de soporte")).toBeInTheDocument();
    expect(r01.getByText("Nueva")).toHaveClass("radar-mp-tag--new");
    expect(r01.getByText("Fuentes: Informe MP-A-2026-09, Informe MP-A-2026-06")).toHaveClass("radar-mp-sources");
    expect(screen.getAllByText("Nueva")).toHaveLength(3);
  });

  it("TC-F1-97: sin indicadores ni Alert del criterio; el criterio se ve con su enlace y la búsqueda sigue", async () => {
    const { container } = await renderAlfa();

    expect(container.querySelector(".radar-mp-kpis")).toBeNull();
    expect(container.querySelector(".ant-alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Volver a mis clientes" })).toBeNull();
    expect(screen.queryByText(demo.criterion)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ver el criterio de prioridad" }));

    expect(await screen.findByText(demo.criterion)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Buscar propuestas/ })).toBeInTheDocument();
    expect(screen.getByText(/^Última búsqueda:/)).toBeInTheDocument();
  });

  it("TC-F1-23: un texto con HTML se muestra literal", async () => {
    const dataset = cloneDemo();
    dataset.recommendations.find((item) => item.id === "r01").text = "<b>hola</b><script>x</script>";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const { container } = await renderAlfa();

    expect(screen.getByText("<b>hola</b><script>x</script>")).toBeInTheDocument();
    expect(container.querySelector("tbody b")).toBeNull();
    expect(container.querySelector("tbody script")).toBeNull();
  });

  it("TC-F1-24: con 23 propuestas reparte 10, 10 y 3 y muestra el total", async () => {
    const dataset = cloneDemo();
    const base = dataset.recommendations.find((item) => item.id === "r04");
    dataset.recommendations = dataset.recommendations.filter((item) => item.clientId !== "c1");
    for (let index = 1; index <= 23; index += 1) {
      dataset.recommendations.push({ ...base, id: `x${String(index).padStart(2, "0")}`, text: `Propuesta número ${index}` });
    }
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const { container } = await renderAlfa();

    expect(tableRows(container)).toHaveLength(10);
    expect(screen.getByText("Total: 23")).toBeInTheDocument();
    fireEvent.click(container.querySelector(".ant-pagination-item-3"));
    expect(tableRows(container)).toHaveLength(3);
    expect(screen.getByText("Propuesta número 23")).toBeInTheDocument();
  });
});

describe("ProposalsTab: costo", () => {
  it("TC-F1-69: título, costo por hora, cinco columnas y los valores de r01 y r02", async () => {
    const { container } = await renderAlfa();

    expect(screen.getByText("Costo por hora de caída del cliente: 400 – 1,200 USD/h")).toBeInTheDocument();
    const headers = Array.from(container.querySelectorAll(".ant-table-thead th")).map((th) => th.textContent);
    expect(headers).toEqual([
      "Propuesta", "Pérdida esperada si no se actúa (12 meses)", "Inversión para actuar", "Balance", "Tu evaluación",
    ]);

    const [, noAction, action, balance] = cellsOf(rowOf(container, R01_TEXT)).map((cell) => within(cell));
    expect(noAction.getByText("≈ 1,500 USD")).toBeInTheDocument();
    // TC-F1-69 (5.3): valor, desglose, escenarios y línea de GBM, en ese orden.
    const lines = Array.from(cellsOf(rowOf(container, R01_TEXT))[1].querySelectorAll(".radar-mp-cost-cell > div"))
      .map((line) => line.textContent);
    expect(lines).toEqual([
      "≈ 1,500 USD",
      "Probabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 7,400 USD",
      "Escenario bajo: 160 USD · alto: 4,920 USD",
      "Para GBM: ≈ 120 USD esperados en horas extra",
    ]);
    expect(noAction.getByText("Categoría: Producto fuera de soporte · provisional")).toBeInTheDocument();
    expect(noAction.getByRole("button", { name: "Ajustar supuestos" })).toBeInTheDocument();
    expect(action.getByText("≈ 3,200 USD")).toBeInTheDocument();
    expect(action.getByText("Escenario bajo: 800 USD · alto: 5,800 USD")).toBeInTheDocument();
    expect(balance.getByText("Actuar cuesta más")).toHaveClass("radar-mp-tag--low");

    expect(within(rowOf(container, R02_TEXT)).getByText("No actuar cuesta ≈1.3 veces más")).toHaveClass("radar-mp-tag--high");
  });

  it.each([["sin cliente", "?tab=propuestas"], ["con un cliente desconocido", "?tab=propuestas&client=zzz"]])(
    "TC-F1-70: %s usa el primer cliente por nombre en las dos lecturas",
    async (_, search) => {
      renderTab(search);

      expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
      expect(service.getRecommendations).toHaveBeenCalledWith("c1");
      expect(service.getCostEstimates).toHaveBeenCalledWith("c1");
    },
  );

  it("TC-F1-70: cambiar de cliente actualiza ?client=", async () => {
    const { container } = await renderAlfa();

    await chooseOption(container.querySelector(".radar-mp-toolbar"), "Cliente Beta");

    await waitFor(() => expect(currentSearch).toBe("?tab=propuestas&client=c2"));
    expect(await screen.findByText("Propuestas para Cliente Beta")).toBeInTheDocument();
  });

  it("TC-F1-71: sin costo por hora muestra el aviso, la línea de GBM y el balance sin dato", async () => {
    const { container } = renderTab("?tab=propuestas&client=c2");

    expect(await screen.findByText("Falta el costo por hora del cliente: se muestra solo el costo para GBM.")).toBeInTheDocument();
    const [, noAction, action, balance] = cellsOf(rowOf(container, R06_TEXT));
    expect(within(noAction).getByText("Falta el costo por hora del cliente")).toBeInTheDocument();
    expect(within(noAction).getByText("Probabilidad de que ocurra: ≈ 20 %")).toBeInTheDocument();
    expect(noAction).not.toHaveTextContent("Si ocurre");
    expect(noAction).not.toHaveTextContent("Escenario bajo");
    expect(within(noAction).getByText("Para GBM: ≈ 120 USD esperados en horas extra")).toBeInTheDocument();
    expect(within(noAction).getByRole("button", { name: "Ajustar supuestos" })).toBeInTheDocument();
    expect(within(balance).getByText("Falta el costo por hora del cliente")).toHaveClass("radar-mp-tag--neutral");
    expect(within(action).getByText("≈ 3,200 USD")).toBeInTheDocument();
  });

  it("TC-F1-72: aviso de una línea y tabla de supuestos con unidades, de solo lectura", async () => {
    await renderAlfa();

    expect(screen.getByText(/^Cifras de ejemplo, todavía no validadas\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ver la tabla de supuestos" }));
    const dialogElement = await screen.findByRole("dialog");
    const dialog = within(dialogElement);
    const headers = Array.from(dialogElement.querySelectorAll(".ant-table-thead th")).map((th) => th.textContent);
    expect(headers).toContain("Horas extra de GBM");
    const rows = dialogElement.querySelectorAll(".ant-table-tbody tr");
    expect(rows).toHaveLength(11);
    const first = within(rows[0]);
    expect(first.getByText("Producto fuera de soporte")).toBeInTheDocument();
    expect(first.getByText("10 – 30 %")).toBeInTheDocument();
    expect(first.getByText("4 – 12 h")).toBeInTheDocument();
    expect(first.getByText("0 – 2,000 USD")).toBeInTheDocument();
    expect(first.getByText("6 – 16 h")).toBeInTheDocument();
    expect(dialog.getByText(/Tarifa de horas extra de GBM: 45 – 65 USD\/h\. Tarifa de ejecución: 50 – 70 USD\/h\./)).toBeInTheDocument();
    expect(dialogElement.querySelector("input, textarea")).toBeNull();

    fireEvent.click(dialog.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("TC-F1-73: el filtro de prioridad alta no llama al service", async () => {
    const { container } = await renderAlfa();
    const checkbox = screen.getByRole("checkbox", { name: "Solo prioridad alta" });
    expect(checkbox).not.toBeChecked();
    expect(tableRows(container)).toHaveLength(5);
    const calls = [service.getCostEstimates.mock.calls.length, service.getRecommendations.mock.calls.length];

    fireEvent.click(checkbox);

    expect(tableRows(container)).toHaveLength(2);
    expect([service.getCostEstimates.mock.calls.length, service.getRecommendations.mock.calls.length]).toEqual(calls);
  });

  it("TC-F1-73: un cliente sin altas avisa con el filtro, y sin propuestas da el mensaje vacío", async () => {
    renderTab("?tab=propuestas&client=c3");
    await screen.findByText("Propuestas para Cliente Gamma");
    fireEvent.click(screen.getByRole("checkbox", { name: "Solo prioridad alta" }));
    expect(screen.getByText("Este cliente no tiene propuestas de prioridad alta.")).toBeInTheDocument();
  });

  it("TC-F1-25 y TC-F1-73: sin propuestas muestra el mensaje vacío de F01", async () => {
    resetMockStore({ latencyMs: 0, scenario: "empty", datasetName: "demo" });
    renderTab();

    expect(await screen.findByText("Este cliente no tiene propuestas por ahora.")).toBeInTheDocument();
  });

  it("TC-F1-25 y TC-F1-74: Spin en carga; error con Reintentar, sin el mensaje técnico", async () => {
    resetMockStore({ latencyMs: 0, scenario: "error", datasetName: "demo" });
    renderTab();

    expect(screen.getByText("Cargando información...")).toBeInTheDocument();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No se pudo cargar la información. Intente de nuevo en unos minutos.");
    expect(screen.queryByText(/falló con estado/)).toBeNull();

    resetMockStore({ latencyMs: 0, scenario: "normal", datasetName: "demo" });
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
  });

  it("TC-F1-74: si falla solo getRecommendations, muestra el error y Reintentar vuelve a llamar a las dos", async () => {
    service.getRecommendations.mockRejectedValueOnce({ message: "prefijo técnico", apiMessage: "El cliente no existe." });
    renderTab();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("El cliente no existe.");
    expect(alert).not.toHaveTextContent("prefijo técnico");
    const costCalls = service.getCostEstimates.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Propuestas para Cliente Alfa")).toBeInTheDocument();
    expect(service.getRecommendations).toHaveBeenCalledTimes(2);
    expect(service.getCostEstimates.mock.calls.length).toBeGreaterThan(costCalls);
  });

  it("TC-F1-75: sin categoría no calcula ni deja calificar el costo, pero sí clasificar", async () => {
    const dataset = cloneDemo();
    const r03 = dataset.recommendations.find((item) => item.id === "r03");
    delete r03.riskCategory;
    r03.priorityReason = "Algo nuevo";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const { container } = await renderAlfa();

    const row = rowOf(container, "Configurar la rotación automática");
    const [, noAction, action, balance, evaluation] = cellsOf(row);
    expect(within(noAction).getByText("Sin categoría: no se puede calcular.")).toBeInTheDocument();
    expect(within(noAction).queryByRole("button", { name: "Ajustar supuestos" })).toBeNull();
    expect(action).toBeEmptyDOMElement();
    expect(balance).toBeEmptyDOMElement();
    const selects = evaluation.querySelectorAll(".ant-select");
    expect(selects[0]).not.toHaveClass("ant-select-disabled");
    expect(selects[1]).toHaveClass("ant-select-disabled");
  });

  it("TC-F1-94: una mejora dice «No aplica», no deja calificar el costo y ?rec= no abre el panel", async () => {
    const { container } = await renderAlfa("?tab=propuestas&client=c1&rec=r05");

    const [, noAction, action, balance, evaluation] = cellsOf(rowOf(container, R05_TEXT));
    expect(within(noAction).getByText("No aplica: es una mejora")).toBeInTheDocument();
    expect(noAction).not.toHaveTextContent("USD");
    expect(within(noAction).queryByRole("button", { name: "Ajustar supuestos" })).toBeNull();
    expect(action).toBeEmptyDOMElement();
    expect(balance).toBeEmptyDOMElement();
    const selects = evaluation.querySelectorAll(".ant-select");
    expect(selects[0]).not.toHaveClass("ant-select-disabled");
    expect(selects[1]).toHaveClass("ant-select-disabled");
    expect(screen.queryByText("Ajustar supuestos", { selector: ".ant-drawer-title" })).toBeNull();
  });
});

describe("ProposalsTab: evaluación y balance", () => {
  it("TC-F1-93: cada pregunta guarda con su función y no bloquea a la otra", async () => {
    let finishClassification;
    service.saveClassification.mockImplementationOnce(() => new Promise((resolve) => {
      finishClassification = resolve;
    }));
    const { container } = await renderAlfa();

    const evaluation = cellsOf(rowOf(container, R01_TEXT))[4];
    const [classification, costRating] = evaluation.querySelectorAll(".radar-mp-evaluation__question");
    expect(within(classification).getByText("¿Qué harías?")).toBeInTheDocument();
    expect(within(costRating).getByText("¿El costo es creíble?")).toBeInTheDocument();
    expect(classification.compareDocumentPosition(costRating) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await chooseOption(classification, "Llevar al cliente");
    expect(service.saveClassification).toHaveBeenCalledWith("r01", { classification: "toClient" });
    expect(service.saveCostRating).not.toHaveBeenCalled();
    expect(classification.querySelector(".ant-select")).toHaveClass("ant-select-disabled");
    expect(costRating.querySelector(".ant-select")).not.toHaveClass("ant-select-disabled");

    await chooseOption(costRating, "Creíble y lo usaría");
    await waitFor(() => expect(service.saveCostRating).toHaveBeenCalledWith("r01", { rating: "credibleWouldUse" }));
    expect(service.saveClassification).toHaveBeenCalledTimes(1);

    finishClassification({ id: "r01", classification: "toClient", reason: null });
    await waitFor(() => expect(classification.querySelector(".ant-select")).not.toHaveClass("ant-select-disabled"));
    expect(classification).toHaveTextContent("Llevar al cliente");
    expect(costRating).toHaveTextContent("Creíble y lo usaría");
  });

  it("TC-F1-95: el balance explica su cálculo con el cursor y con el foco del teclado", async () => {
    const { container } = await renderAlfa();

    const tag = within(rowOf(container, R02_TEXT)).getByText("No actuar cuesta ≈1.3 veces más");
    expect(tag).toHaveAttribute("tabindex", "0");
    fireEvent.mouseEnter(tag);
    const tooltip = await screen.findByText(/Compara la pérdida esperada para el cliente si no se actúa/);
    expect(tooltip).toHaveTextContent("(≈ 1,900 USD)");
    expect(tooltip).toHaveTextContent("con la inversión para actuar (≈ 1,500 USD)");
    expect(tooltip).toHaveTextContent("1.3 veces");
    expect(tooltip).toHaveTextContent("Si la falla ocurre, al cliente le costaría ≈ 3,500 USD.");
    expect(tooltip).toHaveTextContent("punto medio");
    expect(tooltip).toHaveTextContent("Las horas extra de GBM no entran en el balance.");

    const r01Tag = within(rowOf(container, R01_TEXT)).getByText("Actuar cuesta más");
    fireEvent.focus(r01Tag);
    expect(await screen.findByText(/\(≈ 3,200 USD\): 0\.5 veces/)).toBeInTheDocument();
  });

  it("TC-F1-96: ninguna etiqueta dice «fuera de horario» y cada monto lleva USD", async () => {
    const { container } = await renderAlfa("?tab=propuestas&client=c1&rec=r01");
    await screen.findByText("Ajustar supuestos", { selector: ".ant-drawer-title" });
    fireEvent.click(screen.getByRole("button", { name: "Ver la tabla de supuestos" }));
    const dialog = await screen.findByRole("dialog", { name: "Tabla de supuestos" });

    const labels = [
      ...container.querySelectorAll(".ant-table-thead th"),
      ...document.querySelectorAll(".ant-drawer .ant-form-item-label, .ant-drawer dt"),
      ...dialog.querySelectorAll(".ant-table-thead th"),
    ].map((element) => element.textContent);
    expect(labels.length).toBeGreaterThan(20);
    labels.forEach((label) => expect(label).not.toMatch(/fuera de horario/i));

    const amounts = Array.from(container.querySelectorAll(".ant-table-tbody .radar-mp-cost-cell > div"))
      .map((element) => element.textContent)
      .filter((text) => /\d/.test(text));
    expect(amounts.length).toBeGreaterThan(10);
    amounts.forEach((text) => expect(text).toMatch(/(USD|USD esperados en horas extra| %)$/));
  });
});

describe("ProposalsTab: la calculadora se entiende sola (5.3)", () => {
  it("TC-F1-149: «Cómo leer esta tabla» abre la guía de 7 puntos sin llamar al service", async () => {
    await renderAlfa();
    const calls = [
      service.getClients.mock.calls.length,
      service.getRecommendations.mock.calls.length,
      service.getCostEstimates.mock.calls.length,
      service.getCostAssumptions.mock.calls.length,
    ];

    fireEvent.click(screen.getByRole("button", { name: "Cómo leer esta tabla" }));

    const guide = await screen.findByText(/^Pérdida esperada si no se actúa:/);
    const points = Array.from(guide.closest("ol").querySelectorAll("li")).map((item) => item.textContent);
    expect(points).toHaveLength(7);
    expect(points[0]).toMatch(/^Pérdida esperada si no se actúa: lo que el cliente perdería en promedio en 12 meses/);
    expect(points[3]).toContain("no quiere decir que no convenga");
    expect(points[6]).toBe("Todas las cifras son de ejemplo hasta que el negocio valide la tabla de supuestos.");
    expect([
      service.getClients.mock.calls.length,
      service.getRecommendations.mock.calls.length,
      service.getCostEstimates.mock.calls.length,
      service.getCostAssumptions.mock.calls.length,
    ]).toEqual(calls);
  });

  it("TC-F1-151: una fila sin categoría o una mejora no muestra probabilidad ni escenario", async () => {
    const dataset = cloneDemo();
    const r03 = dataset.recommendations.find((item) => item.id === "r03");
    delete r03.riskCategory;
    r03.priorityReason = "Algo nuevo";
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const { container } = await renderAlfa();

    [rowOf(container, "Configurar la rotación automática"), rowOf(container, R05_TEXT)].forEach((row) => {
      const noAction = cellsOf(row)[1];
      expect(noAction).not.toHaveTextContent("Probabilidad de que ocurra");
      expect(noAction).not.toHaveTextContent("Escenario bajo");
    });
  });
});
