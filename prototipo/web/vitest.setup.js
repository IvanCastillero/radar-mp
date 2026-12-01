import "@testing-library/jest-dom/vitest";

// antd 3 consulta window.matchMedia, que jsdom no implementa.
// Los archivos de pruebas con @vitest-environment node no tienen window.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}
