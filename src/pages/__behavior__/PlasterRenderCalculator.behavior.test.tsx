/**
 * Behavioural tests for the plaster and render calculator: a visitor types a
 * wall area, adds a door or window, changes the coat and waste, and starts
 * over. Expected figures are worked by hand from what the visitor typed.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/useTemplates", () => ({
  useUserTemplates: vi.fn(() => ({ templates: [], loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import PlasterRenderCalculator from "@/pages/PlasterRenderCalculator";

function renderPage() {
  return render(
    <MemoryRouter>
      <PlasterRenderCalculator />
    </MemoryRouter>,
  );
}

const type = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });

/** The first layer's quantity in the result table, as a number. */
function firstLayerQuantity(): number {
  const cell = screen.getAllByRole("row")[1].querySelectorAll("td")[1];
  return Number((cell.textContent ?? "").replace(/[^\d.]/g, ""));
}

describe("Plaster & render calculator: a visitor measuring a wall", () => {
  it("takes a 2 × 2 m window off a 100 m² wall, leaving 96 m² net", () => {
    const { container } = renderPage();
    type(screen.getByLabelText(/Wall area, including openings/i), "100");
    fireEvent.click(screen.getByRole("button", { name: /Add Opening/i }));
    type(screen.getAllByLabelText("Opening width")[0], "2");
    type(screen.getAllByLabelText("Opening height")[0], "2");
    type(screen.getAllByLabelText("Opening count")[0], "1");
    expect(container.textContent).toMatch(/96\s*(m²|sq ft)\s*net/);
  });

  it("Start over clears the doors and windows as well as the wall area", () => {
    const { container } = renderPage();
    type(screen.getByLabelText(/Wall area, including openings/i), "60");
    fireEvent.click(screen.getByRole("button", { name: /Add Opening/i }));
    type(screen.getAllByLabelText("Opening width")[0], "2");
    type(screen.getAllByLabelText("Opening height")[0], "2");
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.queryAllByLabelText("Opening width")).toHaveLength(0);
    expect(container.textContent).toMatch(/100\s*(m²|sq ft)\s*net/);
    // A window added after starting over is the only one deducted: 1 × 2 m
    // is 2 m², between 0.5 and 3 m², so 85% (1.7 m²) comes off.
    fireEvent.click(screen.getByRole("button", { name: /Add Opening/i }));
    type(screen.getAllByLabelText("Opening width")[0], "1");
    type(screen.getAllByLabelText("Opening height")[0], "2");
    expect(container.textContent).toMatch(/98\.3\s*(m²|sq ft)\s*net/);
  });

  it("doubling the wall area doubles the material", () => {
    renderPage();
    type(screen.getByLabelText(/Waste/i), "0");
    type(screen.getByLabelText(/Wall area, including openings/i), "50");
    const half = firstLayerQuantity();
    type(screen.getByLabelText(/Wall area, including openings/i), "100");
    expect(half).toBeGreaterThan(0);
    expect(firstLayerQuantity()).toBeCloseTo(half * 2, 0);
  });

  it("switching to interior gypsum plaster changes the system shown", () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /Interior gypsum plaster/i }),
    );
    expect(
      screen.getByRole("button", { name: /Interior gypsum plaster/i }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("heading", { level: 2, name: /gypsum/i }),
    ).toBeInTheDocument();
  });
});
