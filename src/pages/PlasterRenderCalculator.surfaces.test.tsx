/**
 * End to end on the plaster page: a visitor measures a whole building once and
 * gets the inside and the outside, each with its own plaster system, split into
 * what is done now and what is left for later.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/useTemplates", () => ({
  useUserTemplates: vi.fn(() => ({ templates: [], loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlasterRenderCalculator from "./PlasterRenderCalculator";
import { quoteBuildingSurfaces } from "@/lib/estimation/building-surfaces";

function type(label: RegExp | string, value: string) {
  const panel = screen.getByRole("region", {
    name: /Whole building: inside and outside/i,
  });
  const input = within(panel).getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  return input;
}

describe("PlasterRenderCalculator: whole building, both faces", () => {
  it("asks for the envelope before measuring anything", () => {
    render(
      <MemoryRouter>
        <PlasterRenderCalculator />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(
        /Enter the building length and width to measure both faces/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("building-surfaces-result")).toBeNull();
  });

  it("measures both faces once and splits the cost into now and later", () => {
    render(
      <MemoryRouter>
        <PlasterRenderCalculator />
      </MemoryRouter>,
    );
    // The page defaults to metres in the Nigeria fallback market.
    type(/Building length/i, "10");
    type(/Building width/i, "8");
    type(/Storey height/i, "3");
    type(/Internal walls per storey/i, "24");
    type(/Windows: count/i, "4");
    type(/Internal doors: count/i, "3");
    type(/Inside rate/i, "1800");
    type(/Outside rate/i, "2400");
    fireEvent.change(screen.getByLabelText(/What is being done now/i), {
      target: { value: "internal_only" },
    });

    const result = screen.getByTestId("building-surfaces-result");
    expect(within(result).getByTestId("face-external")).toHaveTextContent(
      /later/,
    );
    expect(within(result).getByTestId("face-internal")).toHaveTextContent(
      /now/,
    );
    expect(within(result).getByTestId("face-internal")).toHaveTextContent(
      /bag\(s\) of plaster/,
    );

    // The page agrees with the engine, to the unit.
    const expected = quoteBuildingSurfaces({
      marketCode: "NG",
      lengthM: 10,
      widthM: 8,
      wallHeightM: 3,
      storeys: 1,
      internalWallLengthM: 24,
      openings: [
        { category: "window", widthMm: 1200, heightMm: 1200, count: 4 },
        { category: "internal_door", widthMm: 800, heightMm: 2100, count: 3 },
      ],
      phase: "internal_only",
      rates: { internal: 1800, external: 2400 },
    });
    const digits = (text: string | null) => (text ?? "").replace(/[^0-9]/g, "");
    expect(digits(screen.getByTestId("surfaces-now").textContent)).toContain(
      String(Math.round(expected.nowTotal * 100)),
    );
    expect(digits(screen.getByTestId("surfaces-later").textContent)).toContain(
      String(Math.round(expected.laterTotal * 100)),
    );
    expect(digits(screen.getByTestId("surfaces-total").textContent)).toContain(
      String(Math.round(expected.combinedTotal * 100)),
    );
    expect(expected.nowTotal + expected.laterTotal).toBeCloseTo(
      expected.combinedTotal,
      2,
    );
  });

  it("still measures the outside when the internal walls are not entered", () => {
    render(
      <MemoryRouter>
        <PlasterRenderCalculator />
      </MemoryRouter>,
    );
    type(/Building length/i, "10");
    type(/Building width/i, "8");
    type(/Storey height/i, "3");
    expect(screen.getByTestId("face-external")).toHaveTextContent(/108/);
    expect(screen.getByTestId("face-internal")).toHaveTextContent(
      /Not measured/,
    );
  });
});
