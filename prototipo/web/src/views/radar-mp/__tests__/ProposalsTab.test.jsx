import React, { useState } from "react";
import { MemoryRouter, Route } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import { resetMockStore } from "api/mocks/radar-mp/mock-store.js";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import ProposalsTab, { COLUMN_WIDTHS } from "views/radar-mp/ProposalsTab.jsx";
import { DEFAULT_FILTERS } from "views/radar-mp/helpers.js";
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
    trackEvent: vi.fn(actual.trackEvent),
  };
});

let currentSearch = "";

// Index guarda los filtros; aquí un contenedor mínimo hace lo mismo.
function Harness() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  return <ProposalsTab filters={filters} onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />;
}

function renderTab(search = "?tab=propuestas&client=c1") {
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
  it("TC-F1-69: título, costo por hora, cuatro columnas y los valores de r01", async () => {
    const { container } = await renderAlfa();

    expect(screen.getByText("Costo por hora de caída del cliente: 400 – 1,200 USD/h")).toBeInTheDocument();
    const headers = Array.from(container.querySelectorAll(".ant-table-thead th")).map((th) => th.textContent);
    expect(headers).toEqual([
      "Propuesta", "Producto", "Pérdida esperada si no se actúa (12 meses)", "Inversión para actuar", "Tu evaluación",
    ]);

    const [, , noAction, action] = cellsOf(rowOf(container, R01_TEXT)).map((cell) => within(cell));
    expect(noAction.getByText("≈ 1,500 USD")).toBeInTheDocument();
    // TC-F1-69 (5.3): valor, desglose, escenarios y línea de GBM, en ese orden.
    const lines = Array.from(cellsOf(rowOf(container, R01_TEXT))[2].querySelectorAll(".radar-mp-cost-cell > div"))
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
  });

  it("TC-F1-153: anchos fijos por columna y scroll.x igual a la suma (5.4)", async () => {
    const { container } = await renderAlfa();

    expect(COLUMN_WIDTHS).toEqual({ proposal: 280, product: 160, noAction: 240, action: 200, evaluation: 220 });
    const widths = Array.from(container.querySelectorAll(".ant-table-body colgroup col, .ant-table-content colgroup col"))
      .map((col) => col.style.width || col.getAttribute("width"))
      .filter(Boolean);
    expect(widths.slice(0, 4).map((width) => parseInt(width, 10))).toEqual([280, 160, 240, 200]);
    const table = container.querySelector(".ant-table-body table, .ant-table-content table");
    expect(parseInt(table.style.width, 10)).toBe(1100);
  });

  it("TC-F1-154: la tabla no muestra ningún veredicto de balance (5.4)", async () => {
    const { container } = await renderAlfa();

    expect(container).not.toHaveTextContent(/Balance(?!ador)|No actuar cuesta|Actuar cuesta más|Parecido/);
    expect(container.querySelector(".radar-mp-cost-balance")).toBeNull();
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
    const [, , noAction, action] = cellsOf(rowOf(container, R06_TEXT));
    expect(within(noAction).getByText("Falta el costo por hora del cliente")).toBeInTheDocument();
    expect(within(noAction).getByText("Probabilidad de que ocurra: ≈ 20 %")).toBeInTheDocument();
    expect(noAction).not.toHaveTextContent("Si ocurre");
    expect(noAction).not.toHaveTextContent("Escenario bajo");
    expect(within(noAction).getByText("Para GBM: ≈ 120 USD esperados en horas extra")).toBeInTheDocument();
    expect(within(noAction).getByRole("button", { name: "Ajustar supuestos" })).toBeInTheDocument();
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

  it("TC-F1-73: la prioridad empieza en Todas; Alta deja 2 filas sin llamar al service y no existe el interruptor viejo", async () => {
    const { container } = await renderAlfa();
    const todas = screen.getByRole("radio", { name: "Todas" });
    expect(todas).toBeChecked();
    expect(screen.queryByText("Solo prioridad alta")).toBeNull();
    expect(tableRows(container)).toHaveLength(5);
    const calls = [service.getCostEstimates.mock.calls.length, service.getRecommendations.mock.calls.length];

    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));

    expect(tableRows(container)).toHaveLength(2);
    expect(screen.getByText("Total: 2")).toBeInTheDocument();
    expect([service.getCostEstimates.mock.calls.length, service.getRecommendations.mock.calls.length]).toEqual(calls);
  });

  it("TC-F1-73: un cliente sin altas avisa con el filtro, y sin propuestas da el mensaje vacío", async () => {
    renderTab("?tab=propuestas&client=c3");
    await screen.findByText("Propuestas para Cliente Gamma");
    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));
    expect(screen.getByText("Este cliente no tiene propuestas de prioridad alta.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Baja" }));
    expect(screen.queryByText("Este cliente no tiene propuestas de prioridad alta.")).toBeNull();
    expect(screen.getByText("Total: 1")).toBeInTheDocument();
  });

  it("TC-F1-175: la barra trae Cliente, Producto, Prioridad, Orden y el criterio, en ese orden", async () => {
    const { container } = await renderAlfa();

    const bar = container.querySelector(".radar-mp-filter-bar");
    expect(bar).toBeInTheDocument();
    const labels = Array.from(bar.querySelectorAll(".radar-mp-filter-label")).map((label) => label.textContent);
    expect(labels).toEqual(["Cliente", "Producto", "Prioridad", "Orden"]);
    expect(screen.getAllByRole("radio").map((radio) => radio.closest("label").textContent)).toEqual(["Todas", "Alta", "Media", "Baja"]);
    expect(bar.lastElementChild).toContainElement(screen.getByRole("button", { name: "Ver el criterio de prioridad" }));
    fireEvent.click(bar.querySelectorAll(".ant-select-selection")[2]);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Por prioridad", "Más recientes primero", "Menos recientes primero"]);
  });

  it("TC-F1-175: Más recientes primero ordena por fecha y conserva el número de prioridad", async () => {
    const { container } = await renderAlfa();

    await chooseOption(container.querySelector(".radar-mp-filter-bar .radar-mp-filter-field--sort"), "Más recientes primero");

    const rows = Array.from(tableRows(container));
    // r04 (2026-10-10) es la cuarta por prioridad; r01 y r03 empatan y siguen su orden de prioridad.
    expect(within(rows[0]).getByText("#4")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Fuente más reciente: 2026-10-10")).toBeInTheDocument();
    expect(rows.map((row) => within(row).getByText(/^#\d$/).textContent)).toEqual(["#4", "#1", "#5", "#2", "#3"]);
  });

  it("TC-F1-175: la celda muestra la fuente más reciente y no la línea si ninguna fuente tiene fecha", async () => {
    const dataset = cloneDemo();
    dataset.recommendations.find((item) => item.id === "r05").sources.forEach((source) => { source.date = null; });
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });

    const { container } = await renderAlfa();

    expect(within(rowOf(container, R01_TEXT)).getByText("Fuente más reciente: 2026-09-15")).toBeInTheDocument();
    expect(within(rowOf(container, R05_TEXT)).queryByText(/Fuente más reciente/)).toBeNull();
  });

  it("TC-F1-175: en el selector de cliente, escribir «gamma» deja una opción", async () => {
    const { container } = await renderAlfa();

    const input = container.querySelector(".radar-mp-filter-field--client .ant-select-search__field");
    fireEvent.click(container.querySelector(".radar-mp-filter-field--client .ant-select-selection"));
    fireEvent.change(input, { target: { value: "gamma" } });

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Cliente Gamma"]);
  });

  it("TC-F1-177: Alta registra priority high una sola vez; Más recientes primero registra sort newest", async () => {
    const { container } = await renderAlfa();
    service.trackEvent.mockClear();

    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));
    fireEvent.click(screen.getByRole("radio", { name: "Alta" }));
    await chooseOption(container.querySelector(".radar-mp-filter-field--sort"), "Más recientes primero");

    expect(service.trackEvent.mock.calls).toEqual([
      ["filter_changed", { tab: "propuestas", filter: "priority", value: "high" }],
      ["filter_changed", { tab: "propuestas", filter: "sort", value: "newest" }],
    ]);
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
    const [, , noAction, action, evaluation] = cellsOf(row);
    expect(within(noAction).getByText("Sin categoría: no se puede calcular.")).toBeInTheDocument();
    expect(within(noAction).queryByRole("button", { name: "Ajustar supuestos" })).toBeNull();
    expect(action).toBeEmptyDOMElement();
    const selects = evaluation.querySelectorAll(".ant-select");
    expect(selects[0]).not.toHaveClass("ant-select-disabled");
    expect(selects[1]).toHaveClass("ant-select-disabled");
  });

  it("TC-F1-94: una mejora dice «No aplica», no deja calificar el costo y ?rec= no abre el panel", async () => {
    const { container } = await renderAlfa("?tab=propuestas&client=c1&rec=r05");

    const [, , noAction, action, evaluation] = cellsOf(rowOf(container, R05_TEXT));
    expect(within(noAction).getByText("No aplica: es una mejora")).toBeInTheDocument();
    expect(noAction).not.toHaveTextContent("USD");
    expect(within(noAction).queryByRole("button", { name: "Ajustar supuestos" })).toBeNull();
    expect(action).toBeEmptyDOMElement();
    const selects = evaluation.querySelectorAll(".ant-select");
    expect(selects[0]).not.toHaveClass("ant-select-disabled");
    expect(selects[1]).toHaveClass("ant-select-disabled");
    expect(screen.queryByText("Ajustar supuestos", { selector: ".ant-drawer-title" })).toBeNull();
  });
});

describe("ProposalsTab: evaluación", () => {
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
    // TC-F1-155 (5.4): el punto 4 explica la proporción del panel, no un veredicto.
    expect(points[3]).toBe("Pérdida esperada ÷ inversión (en «Ajustar supuestos»): cuántos USD de pérdida esperada hay por cada USD de inversión. Es un dato para analizar, no una recomendación: mire también cuánto costaría si ocurre.");
    points.forEach((point) => expect(point).not.toContain("Actuar cuesta más"));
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
      const noAction = cellsOf(row)[2];
      expect(noAction).not.toHaveTextContent("Probabilidad de que ocurra");
      expect(noAction).not.toHaveTextContent("Escenario bajo");
    });
  });
});

// Versión 6: columna y filtro «Producto» (sección 14.4).
const PRODUCT_MQ = "IBM MQ";
const PRODUCT_POWER = "Servidores Power";

// Cliente Alfa con dos productos y una propuesta sin producto (conjunto de la versión 5, donde es opcional).
function loadProductDataset() {
  const dataset = cloneDemo();
  delete dataset.schemaVersion;
  const byId = (id) => dataset.recommendations.find((item) => item.id === id);
  byId("r01").product = PRODUCT_POWER;
  byId("r02").product = PRODUCT_MQ;
  byId("r03").product = PRODUCT_POWER;
  byId("r04").product = PRODUCT_MQ;
  delete byId("r05").product;
  resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
}

const productSelect = () => screen.getByLabelText("Producto").closest(".ant-select");
const productEvents = () => service.trackEvent.mock.calls.filter(([type, data]) => type === "filter_changed" && data.filter === "product");

describe("ProposalsTab: producto (v6)", () => {
  it("TC-F1-188: la columna «Producto» va después de «Propuesta» y muestra el producto o «—»", async () => {
    loadProductDataset();
    const { container } = await renderAlfa();

    const headers = Array.from(container.querySelectorAll(".ant-table-thead th")).map((th) => th.textContent);
    expect(headers.slice(0, 3)).toEqual(["Propuesta", "Producto", "Pérdida esperada si no se actúa (12 meses)"]);
    expect(cellsOf(rowOf(container, R01_TEXT))[1].textContent).toBe(PRODUCT_POWER);
    expect(cellsOf(rowOf(container, R05_TEXT))[1].textContent).toBe("—");
  });

  it("TC-F1-188: el filtro lista los productos sin repetir y por nombre, y deja solo los de ese producto", async () => {
    loadProductDataset();
    const { container } = await renderAlfa();
    const noActionBefore = cellsOf(rowOf(container, R01_TEXT))[2].textContent;

    fireEvent.click(productSelect().querySelector(".ant-select-selection"));
    const options = (await screen.findAllByRole("option")).map((option) => option.textContent);
    expect(options).toEqual(["Todos los productos", PRODUCT_MQ, PRODUCT_POWER]);
    fireEvent.click(screen.getAllByRole("option").find((option) => option.textContent === PRODUCT_POWER));

    await waitFor(() => expect(tableRows(container)).toHaveLength(2));
    expect(screen.getByText("Total: 2")).toBeInTheDocument();
    expect(cellsOf(rowOf(container, R01_TEXT))[2].textContent).toBe(noActionBefore);
  });

  it("TC-F1-188: la barra tiene Cliente, Producto, Prioridad y Orden en ese orden", async () => {
    loadProductDataset();
    const { container } = await renderAlfa();

    const labels = Array.from(container.querySelectorAll(".radar-mp-filter-bar .radar-mp-filter-label")).map((label) => label.textContent);
    expect(labels).toEqual(["Cliente", "Producto", "Prioridad", "Orden"]);
  });

  it("TC-F1-188: «Alta» con un producto sin altas muestra el texto de filtros y «Quitar filtros» los vuelve a «all»", async () => {
    loadProductDataset();
    const { container } = await renderAlfa();

    await chooseOption(productSelect().parentElement, PRODUCT_POWER);
    // IBM MQ no tiene propuestas de prioridad baja.
    await chooseOption(productSelect().parentElement, PRODUCT_MQ);
    fireEvent.click(screen.getByRole("radio", { name: "Baja" }));

    expect(await screen.findByText("Este cliente no tiene propuestas con esos filtros.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));

    await waitFor(() => expect(tableRows(container)).toHaveLength(5));
    expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked();
    expect(productSelect().querySelector(".ant-select-selection-selected-value").textContent).toBe("Todos los productos");
  });

  it("TC-F1-188: con «Todos los productos» y una prioridad vacía queda el texto de la 5.5", async () => {
    const dataset = cloneDemo();
    dataset.recommendations = dataset.recommendations.filter((item) => item.id !== "r05");
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
    await renderAlfa();

    fireEvent.click(screen.getByRole("radio", { name: "Baja" }));

    expect(await screen.findByText("Este cliente no tiene propuestas de prioridad baja.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar filtros" })).toBeNull();
  });

  it("TC-F1-188: el selector de producto busca sin importar mayúsculas ni acentos", async () => {
    loadProductDataset();
    await renderAlfa();

    fireEvent.click(productSelect().querySelector(".ant-select-selection"));
    fireEvent.change(productSelect().querySelector("input"), { target: { value: "SERVIDORES" } });

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([PRODUCT_POWER]);
  });

  it("TC-F1-189: sin ningún producto en las propuestas del cliente, el selector no se muestra", async () => {
    const dataset = cloneDemo();
    delete dataset.schemaVersion;
    dataset.recommendations.forEach((item) => { delete item.product; });
    resetMockStore({ latencyMs: 0, scenario: "normal", dataset });
    const { container } = await renderAlfa();

    expect(screen.queryByLabelText("Producto")).toBeNull();
    expect(cellsOf(rowOf(container, R01_TEXT))[1].textContent).toBe("—");
  });

  it("TC-F1-190: el evento lleva «selected» o «all» y nunca el nombre del producto", async () => {
    loadProductDataset();
    await renderAlfa();

    await chooseOption(productSelect().parentElement, PRODUCT_POWER);
    await chooseOption(productSelect().parentElement, PRODUCT_MQ);
    await chooseOption(productSelect().parentElement, "Todos los productos");

    expect(productEvents().map(([, data]) => data)).toEqual([
      { tab: "propuestas", filter: "product", value: "selected" },
      { tab: "propuestas", filter: "product", value: "selected" },
      { tab: "propuestas", filter: "product", value: "all" },
    ]);
    expect(JSON.stringify(service.trackEvent.mock.calls)).not.toContain(PRODUCT_MQ);
  });
});
