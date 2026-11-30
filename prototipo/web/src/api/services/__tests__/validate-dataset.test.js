import { describe, expect, it } from "vitest";
import demo from "api/mocks/radar-mp/fixtures/demo.json";
import { validateDataset } from "api/mocks/radar-mp/validate-dataset.js";

function cloneDemo() {
  return JSON.parse(JSON.stringify(demo));
}

describe("validateDataset", () => {
  it.each([
    ["un cliente con id c/1", (d) => { d.clients[0].id = "c/1"; d.recommendations.forEach((r) => { if (r.clientId === "c1") { r.clientId = "c/1"; } }); }, "clients[0].id"],
    ["una propuesta con id de 41 caracteres", (d) => { d.recommendations[0].id = "r".repeat(41); }, "recommendations[0].id"],
    ["una propuesta con id con espacio", (d) => { d.recommendations[0].id = "r 01"; }, "recommendations[0].id"],
  ])("TC-F1-134: rechaza %s", (_, mutate, field) => {
    const dataset = cloneDemo();
    mutate(dataset);

    expect(() => validateDataset(dataset)).toThrow(expect.objectContaining({ details: expect.stringContaining(field) }));
  });

  it("TC-F1-134: acepta ids de 40 caracteres con guion y guion bajo", () => {
    const dataset = cloneDemo();
    dataset.recommendations[0].id = `r-${"a_".repeat(19)}`;

    expect(() => validateDataset(dataset)).not.toThrow();
  });

  it("TC-F1-42: acepta demo.json", () => {
    expect(validateDataset(demo)).toBe(demo);
  });

  it("TC-F1-42: acepta lastSearchAt nulo y campos adicionales", () => {
    const dataset = cloneDemo();
    dataset.clients[0].lastSearchAt = null;
    dataset.extra = "se ignora";

    expect(() => validateDataset(dataset)).not.toThrow();
  });

  it.each([
    ["una prioridad urgente", (d) => { d.recommendations[0].priority = "urgente"; }, "priority"],
    ["una fuente con tipo XX", (d) => { d.recommendations[0].sources[0].type = "XX"; }, "type"],
    ["un clientId inexistente", (d) => { d.recommendations[0].clientId = "c99"; }, "clientId"],
    ["sources vacío", (d) => { d.recommendations[0].sources = []; }, "sources"],
    ["ids de propuesta repetidos", (d) => { d.recommendations[1].id = d.recommendations[0].id; }, "id"],
    ["ids de cliente repetidos", (d) => { d.clients[1].id = d.clients[0].id; }, "id"],
    ["un risk sin la frase inicial", (d) => { d.recommendations[0].risk = "Puede fallar."; }, "risk"],
    ["isNew que no es booleano", (d) => { d.recommendations[0].isNew = "sí"; }, "isNew"],
    ["una fecha de fuente inválida", (d) => { d.recommendations[0].sources[0].date = "15/09/2026"; }, "date"],
    ["un criterion vacío", (d) => { d.criterion = " "; }, "criterion"],
    ["sin sdl.displayName", (d) => { d.sdl = {}; }, "displayName"],
    ["un lastSearchAt que no es fecha", (d) => { d.clients[0].lastSearchAt = "ayer"; }, "lastSearchAt"],
  ])("TC-F1-42: rechaza %s", (_, mutate, field) => {
    const dataset = cloneDemo();
    mutate(dataset);

    let error;
    try {
      validateDataset(dataset);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeDefined();
    expect(error.details).toContain(field);
  });

  it("TC-F1-42: rechaza un valor que no es objeto", () => {
    expect(() => validateDataset(null)).toThrow();
  });
});

describe("validateDataset con los campos de la calculadora", () => {
  function withoutCostFields() {
    const dataset = cloneDemo();
    delete dataset.costAssumptions;
    dataset.clients.forEach((client) => { delete client.hourlyCost; });
    dataset.recommendations.forEach((item) => { delete item.riskCategory; });
    return dataset;
  }

  it("TC-F1-60: acepta demo.json exigiendo la tabla de supuestos", () => {
    expect(() => validateDataset(demo, { requireCostAssumptions: true })).not.toThrow();
  });

  it("TC-F1-60: acepta un conjunto del v2 sin riskCategory, hourlyCost ni costAssumptions", () => {
    expect(() => validateDataset(withoutCostFields())).not.toThrow();
  });

  it("TC-F1-61: sin costAssumptions falla si se exige la tabla", () => {
    expect(() => validateDataset(withoutCostFields(), { requireCostAssumptions: true })).toThrow();
  });

  it.each([
    ["un riskCategory desconocido", (d) => { d.recommendations[0].riskCategory = "otra"; }, "riskCategory"],
    ["hourlyCost con mínimo mayor que máximo", (d) => { d.clients[0].hourlyCost = [900, 400]; }, "hourlyCost"],
    ["hourlyCost que no es par", (d) => { d.clients[0].hourlyCost = 500; }, "hourlyCost"],
    ["un par con un negativo", (d) => { d.costAssumptions.categories.data_loss.otherCosts = [-1, 10]; }, "otherCosts"],
    ["una probabilidad mayor que 100", (d) => { d.costAssumptions.categories.data_loss.probability = [10, 120]; }, "probability"],
    ["una categoría sin label", (d) => { delete d.costAssumptions.categories.data_loss.label; }, "label"],
    ["una categoría desconocida en la tabla", (d) => { d.costAssumptions.categories.otra = d.costAssumptions.categories.data_loss; }, "otra"],
    ["una tarifa general que falta", (d) => { delete d.costAssumptions.globals.actionRate; }, "actionRate"],
    ["un riskCategory que no está en la tabla del conjunto", (d) => { delete d.costAssumptions.categories.unsupported_product; }, "riskCategory"],
  ])("TC-F1-60: rechaza %s", (_, mutate, field) => {
    const dataset = cloneDemo();
    mutate(dataset);

    let error;
    try {
      validateDataset(dataset);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeDefined();
    expect(error.details).toContain(field);
  });
});

describe("validateDataset: país del cliente (5.5)", () => {
  it("TC-F1-170: con requireCountry rechaza un cliente sin country y uno con un nombre en vez de código", () => {
    const missing = cloneDemo();
    delete missing.clients[1].country;
    const named = cloneDemo();
    named.clients[0].country = "Panamá";

    expect(() => validateDataset(missing, { requireCountry: true })).toThrow(
      expect.objectContaining({ details: expect.stringContaining("clients[1].country") }),
    );
    expect(() => validateDataset(named, { requireCountry: true })).toThrow(
      expect.objectContaining({ details: expect.stringContaining("clients[0].country") }),
    );
  });

  it("TC-F1-170: sin la opción acepta un conjunto sin country y rechaza uno con XX", () => {
    const missing = cloneDemo();
    missing.clients.forEach((client) => { delete client.country; });
    const unknown = cloneDemo();
    unknown.clients[2].country = "XX";

    expect(() => validateDataset(missing)).not.toThrow();
    expect(() => validateDataset(unknown)).toThrow(expect.objectContaining({ details: expect.stringContaining("clients[2].country") }));
  });

  it("TC-F1-170: demo.json trae los países de la sección 13.2 y pasa con requireCountry", () => {
    expect(() => validateDataset(demo, { requireCountry: true })).not.toThrow();
    expect(demo.clients.map((client) => client.country)).toEqual(["PA", "CR", "PA"]);
  });
});
