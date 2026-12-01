import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import FictitiousDataBanner from "components/radar-mp/FictitiousDataBanner.jsx";

const MAIN_TEXT = "Todos los datos de este sitio son ficticios, generados para probar el prototipo. "
  + "No corresponden a clientes, personas ni contratos reales.";
const DESKTOP_TEXT = "Este prototipo está pensado para usarse en computadora.";
const NARROW_QUERY = "(max-width: 1023px)";

const originalMatchMedia = window.matchMedia;

/** Simula matchMedia con un ancho de ventana y permite cambiarlo en caliente. */
function mockViewport(initialWidth) {
  let width = initialWidth;
  const listeners = new Set();
  window.matchMedia = (query) => {
    const mql = {
      media: query,
      get matches() {
        return query === NARROW_QUERY && width <= 1023;
      },
      addListener: (fn) => listeners.add(fn),
      removeListener: (fn) => listeners.delete(fn),
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: (_type, fn) => listeners.delete(fn),
    };
    return mql;
  };
  return {
    listenerCount: () => listeners.size,
    resize: (next) => {
      width = next;
      act(() => {
        listeners.forEach((fn) => fn({ matches: width <= 1023, media: NARROW_QUERY }));
      });
    },
  };
}

describe("FictitiousDataBanner", () => {
  beforeEach(() => mockViewport(1280));
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("TC-F1-100: muestra el texto exacto, con ícono, role status y sin botón de cerrar", () => {
    const { container } = render(<FictitiousDataBanner />);

    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(MAIN_TEXT);
    expect(container.querySelector(".ant-alert-icon")).not.toBeNull();
    expect(container.querySelector(".ant-alert-close-icon")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("TC-F1-101: con 800 px agrega la línea de uso en computadora", () => {
    mockViewport(800);
    render(<FictitiousDataBanner />);

    expect(screen.getByText(DESKTOP_TEXT)).toBeInTheDocument();
  });

  it("TC-F1-101: con 1280 px no agrega la línea de uso en computadora", () => {
    render(<FictitiousDataBanner />);

    expect(screen.queryByText(DESKTOP_TEXT)).toBeNull();
  });

  it("TC-F1-101: al pasar de 1280 a 800 px aparece sin volver a montar", () => {
    const viewport = mockViewport(1280);
    render(<FictitiousDataBanner />);
    expect(screen.queryByText(DESKTOP_TEXT)).toBeNull();

    viewport.resize(800);

    expect(screen.getByText(DESKTOP_TEXT)).toBeInTheDocument();
  });

  it("TC-F1-101: retira el listener al desmontar", () => {
    const viewport = mockViewport(1280);
    const { unmount } = render(<FictitiousDataBanner />);
    expect(viewport.listenerCount()).toBe(1);

    unmount();

    expect(viewport.listenerCount()).toBe(0);
  });
});
