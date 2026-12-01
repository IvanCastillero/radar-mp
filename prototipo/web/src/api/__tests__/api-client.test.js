import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "api/services/radar-mp.service.js";
import { createApiClient } from "api/api-client.js";

const BASE = "https://api.ejemplo.test";

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe("api-client (D-V06)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("TC-F1-108: GET sobre la URL base, sin cookies ni credenciales, y devuelve data", async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ success: true, data: { ok: 1 }, message: "" }));
    const client = createApiClient({ baseUrl: `${BASE}/`, fetchFn });

    const data = await client.get("/sdl/T4K2Q8M1ZP/answers");

    expect(data).toEqual({ ok: 1 });
    const [url, options] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE}/sdl/T4K2Q8M1ZP/answers`);
    expect(options.method).toBe("GET");
    expect(options.credentials).toBe("omit");
    expect(options.body).toBeUndefined();
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("TC-F1-108: PUT y POST envían el cuerpo como JSON", async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ success: true, data: {}, message: "" }));
    const client = createApiClient({ baseUrl: BASE, fetchFn });

    await client.put("/a", { x: 1 });
    await client.post("/b", { y: "dos" });

    const [, putOptions] = fetchFn.mock.calls[0];
    const [, postOptions] = fetchFn.mock.calls[1];
    expect(putOptions.method).toBe("PUT");
    expect(JSON.parse(putOptions.body)).toEqual({ x: 1 });
    expect(putOptions.headers["content-type"]).toBe("application/json");
    expect(postOptions.method).toBe("POST");
    expect(JSON.parse(postOptions.body)).toEqual({ y: "dos" });
  });

  it.each([
    ["falla de red", () => Promise.reject(new Error("detalle de red secreto"))],
    ["estado 500", () => Promise.resolve(jsonResponse({ success: false, message: "detalle interno" }, 500))],
    ["success false con 200", () => Promise.resolve(jsonResponse({ success: false, data: null, message: "detalle interno" }))],
    ["JSON ilegible", () => Promise.resolve({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } })],
  ])("TC-F1-108: %s lanza ServiceError con apiMessage genérico, sin exponer el detalle", async (_, impl) => {
    const client = createApiClient({ baseUrl: BASE, fetchFn: vi.fn(impl) });

    const error = await client.get("/x").catch((caught) => caught);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error.apiMessage).toBe("No se pudo completar la solicitud. Intente de nuevo.");
    expect(error.apiMessage).not.toMatch(/detalle/);
  });

  it("TC-F1-108: a los 10 s aborta la petición y lanza ServiceError", async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("abortado", "AbortError")));
    }));
    const client = createApiClient({ baseUrl: BASE, fetchFn });

    const pending = client.get("/x").catch((caught) => caught);
    await vi.advanceTimersByTimeAsync(9999);
    expect(fetchFn.mock.calls[0][1].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const error = await pending;

    expect(fetchFn.mock.calls[0][1].signal.aborted).toBe(true);
    expect(error).toBeInstanceOf(ServiceError);
    expect(error.status).toBe(504);
  });

  describe("valores por defecto", () => {
    beforeEach(() => {
      vi.stubEnv("VITE_RADAR_API_URL", BASE);
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("TC-F1-108: sin inyección lee VITE_RADAR_API_URL y el fetch global al llamar", async () => {
      const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: 7, message: "" }));
      vi.stubGlobal("fetch", fetchMock);

      const data = await createApiClient().get("/ping");

      expect(data).toBe(7);
      expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/ping`);
    });
  });
});
