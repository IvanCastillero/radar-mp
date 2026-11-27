import { fireEvent, screen } from "@testing-library/react";

/**
 * Abre un Select de antd 3 y elige una opción por su texto.
 * @param {HTMLElement} container Elemento que contiene el Select.
 * @param {string} optionLabel Texto de la opción.
 */
export async function chooseOption(container, optionLabel) {
  fireEvent.click(container.querySelector(".ant-select-selection"));
  const options = await screen.findAllByRole("option");
  // Los desplegables ya usados quedan ocultos en el documento; el último es el recién abierto.
  const matches = options.filter((option) => option.textContent === optionLabel);
  fireEvent.click(matches[matches.length - 1]);
}
