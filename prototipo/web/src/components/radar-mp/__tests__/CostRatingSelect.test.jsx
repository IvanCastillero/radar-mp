import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CostRatingSelect from "components/radar-mp/cost/CostRatingSelect.jsx";
import { chooseOption } from "components/radar-mp/__tests__/select-helpers.js";

const OPTIONS = ["Sin calificar", "Creíble y lo usaría", "Creíble, pero no lo usaría", "No creíble"];

function renderSelect({ onSave = vi.fn(), rating = "pending" } = {}) {
  const onSaved = vi.fn();
  const utils = render(
    <CostRatingSelect recommendationId="r01" rating={rating} onSave={onSave} onSaved={onSaved} />,
  );
  return { ...utils, onSave, onSaved };
}

const selectedText = (container) => container.querySelector(".ant-select-selection-selected-value").textContent;

function typeReason(text) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
}

describe("CostRatingSelect", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("TC-F1-81: ofrece las cuatro opciones y «Creíble y lo usaría» guarda sin motivo", async () => {
    const onSave = vi.fn().mockResolvedValue({ id: "r01", rating: "credibleWouldUse", reason: null });
    const { container, onSaved } = renderSelect({ onSave });

    fireEvent.click(container.querySelector(".ant-select-selection"));
    const labels = (await screen.findAllByRole("option")).map((option) => option.textContent);
    expect(labels).toEqual(OPTIONS);
    fireEvent.click(screen.getAllByRole("option").find((option) => option.textContent === "Creíble y lo usaría"));

    expect(onSave).toHaveBeenCalledWith("r01", { rating: "credibleWouldUse" });
    expect(await screen.findByText("Calificación guardada.")).toBeInTheDocument();
    expect(selectedText(container)).toBe("Creíble y lo usaría");
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ rating: "credibleWouldUse" }));
  });

  it("TC-F1-82: «No creíble» pide un motivo de al menos 10 caracteres", async () => {
    const onSave = vi.fn().mockResolvedValue({ id: "r01", rating: "notCredible", reason: "1234567890" });
    const { container } = renderSelect({ onSave });

    await chooseOption(container, "No creíble");

    expect(await screen.findByText("Marcar como «No creíble»")).toBeInTheDocument();
    expect(screen.getByText("¿Qué no le convence del costo?")).toBeInTheDocument();
    expect(screen.getByText(/No escriba nombres de clientes ni de personas\./)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    typeReason("123456789");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Escriba un motivo de al menos 10 caracteres.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    typeReason("1234567890");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("r01", { rating: "notCredible", reason: "1234567890" }));
  });

  it("TC-F1-82: «Creíble, pero no lo usaría» también pide motivo", async () => {
    const { container, onSave } = renderSelect();

    await chooseOption(container, "Creíble, pero no lo usaría");

    expect(await screen.findByText("Marcar como «Creíble, pero no lo usaría»")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("TC-F1-83: Cancelar vuelve al valor anterior sin llamar al service", async () => {
    const { container, onSave } = renderSelect({ rating: "credibleWouldUse" });

    await chooseOption(container, "No creíble");
    await screen.findByText("Marcar como «No creíble»");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(selectedText(container)).toBe("Creíble y lo usaría");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("TC-F1-83: deshabilita el selector mientras guarda y revierte si falla", async () => {
    let rejectSave;
    const onSave = vi.fn(() => new Promise((resolve, reject) => { rejectSave = reject; }));
    const { container } = renderSelect({ onSave });

    await chooseOption(container, "Creíble y lo usaría");

    expect(container.querySelector(".ant-select-disabled")).not.toBeNull();
    rejectSave({ apiMessage: "La calificación no es válida." });

    expect(await screen.findByText("La calificación no es válida.")).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector(".ant-select-disabled")).toBeNull());
    expect(selectedText(container)).toBe("Sin calificar");
  });

  it("TC-F1-123: si falla el guardado desde el modal, sigue abierto con el texto y un segundo Guardar que resuelve lo cierra", async () => {
    const onSave = vi.fn()
      .mockRejectedValueOnce({ apiMessage: "No se pudo guardar la calificación. Intente de nuevo." })
      .mockResolvedValueOnce({ id: "r01", rating: "notCredible", reason: "1234567890" });
    const { container } = renderSelect({ onSave, rating: "credibleWouldUse" });

    await chooseOption(container, "No creíble");
    typeReason("1234567890");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("No se pudo guardar la calificación. Intente de nuevo.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).not.toHaveClass("ant-btn-loading"));
    expect(document.querySelector(".ant-modal-wrap")).toBeVisible();
    expect(screen.getByRole("textbox")).toHaveValue("1234567890");
    expect(selectedText(container)).toBe("Creíble y lo usaría");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(document.querySelector(".ant-modal-wrap").style.display).toBe("none"));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(selectedText(container)).toBe("No creíble");
  });

  it("TC-F1-123: mientras guarda desde el modal, este sigue abierto con Guardar en carga", async () => {
    let resolveSave;
    const onSave = vi.fn(() => new Promise((resolve) => { resolveSave = resolve; }));
    const { container } = renderSelect({ onSave });

    await chooseOption(container, "No creíble");
    typeReason("1234567890");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(screen.getByRole("button", { name: /Guardar/ })).toHaveClass("ant-btn-loading"));
    expect(document.querySelector(".ant-modal-wrap")).toBeVisible();
    resolveSave({ id: "r01", rating: "notCredible", reason: "1234567890" });
    await waitFor(() => expect(document.querySelector(".ant-modal-wrap").style.display).toBe("none"));
  });
});
