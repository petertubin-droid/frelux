import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import PlanStudioShowcase from "./PlanStudioShowcase";

describe("homepage Plan Studio sample", () => {
  it("shows the two-bedroom bungalow Economy A plan as a full architectural drawing", () => {
    render(
      <MemoryRouter>
        <PlanStudioShowcase />
      </MemoryRouter>,
    );
    const drawing = screen.getByTestId("home-plan-drawing");
    expect(drawing).toHaveAccessibleName(/Two-bedroom bungalow, Economy A/);
    const text = drawing.textContent ?? "";
    expect(text).toMatch(/GROUND FLOOR PLAN/i);
    expect(text).toMatch(/BEDROOM 2/i);
    expect(text).toMatch(/MASTER BEDROOM/i);
    expect(text).toMatch(/SCALE 1:100/i);
    expect(
      drawing.querySelectorAll("svg line, svg path").length,
    ).toBeGreaterThan(20);
  });
});
