import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import ClassificationSelect from "components/radar-mp/recommendations/ClassificationSelect.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

vi.mock("api/services/radar-mp.service.js", () => ({ saveClassification: vi.fn() }));

const RECOMMENDATION = { id: "r1", position: 1, classification: "pending", reason: null };

function renderSelect(onSaved = vi.fn()) {
  const utils = render(<ClassificationSelect recommendation={RECOMMENDATION} onSaved={onSaved} />);
  return { ...utils, onSaved };
}

function typeReason(text) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
}

describe("ClassificationSelect", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("TC-F1-26: «Llevar al cliente» guarda al momento y avisa", async () => {
    service.saveClassification.mockResolvedValue({ ...RECOMMENDATION, classification: "toClient" });

    const { container, onSaved } = renderSelect();
    await chooseOption(container, "Llevar al cliente");

    expect(service.saveClassification).toHaveBeenCalledWith("r1", { classification: "toClient" });
    expect(await screen.findByText("Clasificación guardada.")).toBeInTheDocument();
    expect(container.querySelector(".ant-select-selection-selected-value")).toHaveTextContent("Llevar al cliente");
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ classification: "toClient" }));
  });

  it("TC-F1-27: «Incorrecta» abre el modal sin llamar al service y valida el motivo", async () => {
    service.saveClassification.mockResolvedValue({ ...RECOMMENDATION, classification: "incorrect", reason: "ya se ejecutó" });

    const { container } = renderSelect();
    await chooseOption(container, "Incorrecta");

    expect(await screen.findByText("Marcar como «incorrecta»")).toBeInTheDocument();
    expect(service.saveClassification).not.toHaveBeenCalled();
    typeReason("abc");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Escriba un motivo de al menos 5 caracteres.")).toBeInTheDocument();
    expect(service.saveClassification).not.toHaveBeenCalled();

    typeReason("ya se ejecutó");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(service.saveClassification).toHaveBeenCalledWith("r1", {
      classification: "incorrect", reason: "ya se ejecutó",
    }));
  });

  it("TC-F1-27: un motivo de solo espacios no es válido", async () => {
    const { container } = renderSelect();
    await chooseOption(container, "Sin valor");
    await screen.findByText("Marcar como «sin valor»");

    typeReason("        ");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Escriba un motivo de al menos 5 caracteres.")).toBeInTheDocument();
    expect(service.saveClassification).not.toHaveBeenCalled();
  });

  it("TC-F1-28: «Cancelar» cierra, deja «Sin clasificar», no llama al service y al reabrir el campo está vacío", async () => {
    const { container } = renderSelect();
    await chooseOption(container, "Incorrecta");
    typeReason("texto a medio escribir");

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(document.querySelector(".ant-modal-wrap")).not.toBeVisible());
    expect(container.querySelector(".ant-select-selection-selected-value")).toHaveTextContent("Sin clasificar");
    expect(service.saveClassification).not.toHaveBeenCalled();
    await chooseOption(container, "Incorrecta");
    expect(await screen.findByRole("textbox")).toHaveValue("");
  });

  it("TC-F1-29: la ayuda del modal advierte que no se escriban nombres", async () => {
    const { container } = renderSelect();
    await chooseOption(container, "Incorrecta");

    expect(await screen.findByText(
      "Por ejemplo: ya se ejecutó, no aplica a este cliente, la propuesta no tiene sustento. No escriba nombres de clientes ni de personas.",
    )).toBeInTheDocument();
  });

  it("TC-F1-30: deshabilita el selector mientras guarda y, si falla, avisa con apiMessage y vuelve al valor anterior", async () => {
    let reject;
    service.saveClassification.mockReturnValue(new Promise((_, rej) => { reject = rej; }));

    const { container } = renderSelect();
    await chooseOption(container, "Llevar a comercial");

    expect(container.querySelector(".ant-select")).toHaveClass("ant-select-disabled");
    reject({ message: "prefijo técnico", apiMessage: "La clasificación no es válida." });

    expect(await screen.findByText("La clasificación no es válida.")).toBeInTheDocument();
    expect(screen.queryByText("prefijo técnico")).not.toBeInTheDocument();
    await waitFor(() => expect(container.querySelector(".ant-select")).not.toHaveClass("ant-select-disabled"));
    expect(container.querySelector(".ant-select-selection-selected-value")).toHaveTextContent("Sin clasificar");
  });

  it("TC-F1-30: sin apiMessage usa el texto propio", async () => {
    service.saveClassification.mockRejectedValue(new Error("falla técnica"));

    const { container } = renderSelect();
    await chooseOption(container, "Llevar a comercial");

    expect(await screen.findByText("No se pudo guardar la clasificación. Intente de nuevo.")).toBeInTheDocument();
  });

  it("TC-F1-123: si el service rechaza, el modal sigue abierto con el texto escrito y un segundo Guardar que resuelve lo cierra", async () => {
    service.saveClassification.mockRejectedValueOnce({ apiMessage: "No se pudo guardar la clasificación. Intente de nuevo." });
    service.saveClassification.mockResolvedValueOnce({ ...RECOMMENDATION, classification: "incorrect", reason: "ya se ejecutó" });

    const { container } = renderSelect();
    await chooseOption(container, "Incorrecta");
    typeReason("ya se ejecutó");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("No se pudo guardar la clasificación. Intente de nuevo.")).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector(".ant-modal-wrap")).toBeVisible());
    expect(screen.getByRole("textbox")).toHaveValue("ya se ejecutó");
    expect(container.querySelector(".ant-select-selection-selected-value")).toHaveTextContent("Sin clasificar");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(document.querySelector(".ant-modal-wrap")).not.toBeVisible());
    expect(service.saveClassification).toHaveBeenCalledTimes(2);
    expect(container.querySelector(".ant-select-selection-selected-value")).toHaveTextContent("Incorrecta");
  });

  it("TC-F1-123: mientras guarda, el modal sigue abierto con Guardar en carga", async () => {
    let resolve;
    service.saveClassification.mockReturnValue(new Promise((res) => { resolve = res; }));

    const { container } = renderSelect();
    await chooseOption(container, "Incorrecta");
    typeReason("ya se ejecutó");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(screen.getByRole("button", { name: /Guardar/ })).toHaveClass("ant-btn-loading"));
    expect(document.querySelector(".ant-modal-wrap")).toBeVisible();
    expect(screen.getByRole("textbox")).toHaveValue("ya se ejecutó");
    resolve({ ...RECOMMENDATION, classification: "incorrect", reason: "ya se ejecutó" });
    await waitFor(() => expect(document.querySelector(".ant-modal-wrap")).not.toBeVisible());
  });
});
