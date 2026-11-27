import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PriorityTag from "components/radar-mp/recommendations/PriorityTag.jsx";

describe("PriorityTag", () => {
  it.each([
    ["high", "Alta"],
    ["medium", "Media"],
    ["low", "Baja"],
  ])("muestra %s como %s con su clase", (priority, label) => {
    render(<PriorityTag priority={priority} />);

    expect(screen.getByText(label)).toHaveClass(`radar-mp-tag--${priority}`);
  });

  it("no muestra nada con una prioridad desconocida", () => {
    const { container } = render(<PriorityTag priority="otra" />);

    expect(container).toBeEmptyDOMElement();
  });
});
