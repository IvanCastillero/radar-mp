import React, { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as service from "api/services/radar-mp.service.js";
import SearchProposalsButton from "components/radar-mp/recommendations/SearchProposalsButton.jsx";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";
import { DEFAULT_FILTERS, formatSearchDate } from "views/radar-mp/helpers.js";

vi.mock("api/services/radar-mp.service.js", () => ({ getClients: vi.fn(), searchProposals: vi.fn(), trackEvent: vi.fn() }));

// 2026-11-04T03:00Z es 2026-11-03 22:00 en Panamá (UTC-5, sin horario de verano).
const ISO_DATE = "2026-11-04T03:00:00.000Z";

// Index guarda los filtros; aquí un contenedor mínimo hace lo mismo.
function Harness() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  return <ClientsTab filters={filters} onFiltersChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />;
}

describe("Fechas en la zona horaria del navegador", () => {
  beforeAll(() => {
    process.env.TZ = "America/Panama";
  });

  it("TC-F1-122: formatSearchDate da 2026-11-03 con TZ=America/Panama", () => {
    expect(formatSearchDate(ISO_DATE)).toBe("2026-11-03");
    expect(formatSearchDate(null)).toBe("Sin búsquedas");
  });

  it("TC-F1-122: «Última búsqueda» del botón muestra la fecha local", () => {
    render(
      <MemoryRouter>
        <SearchProposalsButton clientId="c1" clientName="Cliente Alfa" lastSearchAt={ISO_DATE} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Última búsqueda: 2026-11-03")).toBeInTheDocument();
  });

  it("TC-F1-122: «Última búsqueda» de Mis clientes muestra la fecha local", async () => {
    service.getClients.mockResolvedValue([
      { id: "c1", name: "Cliente Alfa", segment: "Value", recommendationCount: 5, highPriorityCount: 2, newCount: 3, pendingCount: 5, lastSearchAt: ISO_DATE },
    ]);
    render(
      <MemoryRouter initialEntries={["/main/radar-mp"]}>
        <Harness />
      </MemoryRouter>,
    );

    expect(await screen.findByText("2026-11-03")).toBeInTheDocument();
  });
});
