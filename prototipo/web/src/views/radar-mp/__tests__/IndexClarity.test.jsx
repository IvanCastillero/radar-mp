import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initClarity } from "api/services/clarity.js";
import * as service from "api/services/radar-mp.service.js";
import Index from "views/radar-mp/Index.jsx";

vi.mock("api/services/clarity.js", () => ({ initClarity: vi.fn() }));
vi.mock("api/services/radar-mp.service.js", () => ({
  isBackendEnabled: vi.fn(() => false),
  trackEvent: vi.fn(),
  getMe: vi.fn(),
  getClients: vi.fn(),
  getRecommendations: vi.fn(),
  getCostEstimates: vi.fn(),
  getCostAssumptions: vi.fn(),
}));

describe("TC-F1-196: Index inicia Clarity al montar", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    service.getMe.mockResolvedValue({ displayName: "SDL de prueba", role: "SDL" });
    service.getClients.mockResolvedValue([]);
  });

  it("llama initClarity una sola vez, antes de site_opened", async () => {
    render(<MemoryRouter><Index /></MemoryRouter>);

    await waitFor(() => expect(service.trackEvent).toHaveBeenCalledWith("site_opened"));

    expect(initClarity).toHaveBeenCalledTimes(1);
    expect(initClarity.mock.invocationCallOrder[0]).toBeLessThan(service.trackEvent.mock.invocationCallOrder[0]);
  });
});
