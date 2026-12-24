/**
 * Area & land plot sizes and the Roofing tab's rise-and-run pitch.
 *
 * Hand-worked (1 ft² = 0.09290304 m², 1 acre = 43,560 ft² = 4,046.8564 m²):
 *   60 x 120 ft = 7,200 ft² = 668.90 m², 800 yd², 0.165 acres, 0.0669 ha,
 *     43,560 / 7,200 = 6.05 plots per acre
 *   50 x 100 ft = 5,000 ft² = 464.52 m², 8.71 plots per acre
 *   30 x 40 m = 1,200 m² = 12,917 ft², 0.297 acres, 0.12 ha, 3.37 per acre
 *   rise 1 / run 2: atan(0.5) = 26.57°; 6 in 12 is the same; 1 / 1 = 45°
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function openTab(name: RegExp) {
  render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name }));
}
const set = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });
const byId = (id: string) => document.getElementById(id)!;
const row = (label: string) =>
  screen.getByText(label, { selector: "span" }).nextElementSibling!.textContent;

describe("UnitConverter: plot sizes", () => {
  it("works out the default 60 x 120 ft plot in every unit", () => {
    openTab(/^Area & land$/i);
    expect(row("Square metres")).toBe("668.9 m²");
    expect(row("Square feet")).toBe("7200 ft²");
    expect(row("Square yards")).toBe("800 yd²");
    expect(row("Acres")).toBe("0.165 acres");
    expect(row("Hectares")).toBe("0.0669 ha");
    expect(row("Plots of this size per acre")).toBe("6.05");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("loads a preset into the size fields", () => {
    openTab(/^Area & land$/i);
    fireEvent.click(screen.getByRole("button", { name: /^50 x 100 ft/ }));
    expect((byId("plot-width") as HTMLInputElement).value).toBe("50");
    expect((byId("plot-depth") as HTMLInputElement).value).toBe("100");
    expect(row("Square metres")).toBe("464.52 m²");
    expect(row("Plots of this size per acre")).toBe("8.71");
  });

  it("measures a custom plot in metres", () => {
    openTab(/^Area & land$/i);
    set(byId("plot-unit"), "m");
    set(byId("plot-width"), "30");
    set(byId("plot-depth"), "40");
    expect(row("Square metres")).toBe("1200 m²");
    expect(row("Square feet")).toBe("12917 ft²");
    expect(row("Acres")).toBe("0.297 acres");
    expect(row("Hectares")).toBe("0.12 ha");
    expect(row("Plots of this size per acre")).toBe("3.37");
  });

  it("says which side is missing instead of a silent n/a", () => {
    openTab(/^Area & land$/i);
    set(byId("plot-width"), "");
    expect(row("Square metres")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Width: enter a number.",
    );
    set(byId("plot-width"), "60");
    set(byId("plot-depth"), "0");
    expect(row("Acres")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Depth: enter a size above 0.",
    );
    set(byId("plot-depth"), "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Depth: cannot be negative.",
    );
    set(byId("plot-depth"), "120");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(row("Square metres")).toBe("668.9 m²");
  });
});

describe("UnitConverter: roof pitch from rise and run", () => {
  it("turns a site rise and run into degrees", () => {
    openTab(/^Roofing$/i);
    expect(screen.getByText("That is 26.57 degrees.")).toBeInTheDocument();
    set(screen.getByLabelText("Rise"), "6");
    set(screen.getByLabelText("Run"), "12");
    expect(screen.getByText("That is 26.57 degrees.")).toBeInTheDocument();
    set(screen.getByLabelText("Run"), "6");
    expect(screen.getByText("That is 45 degrees.")).toBeInTheDocument();
  });

  it("asks for a measurement when the run is zero or blank", () => {
    openTab(/^Roofing$/i);
    for (const bad of ["0", "", "-2"]) {
      set(screen.getByLabelText("Run"), bad);
      expect(
        screen.getByText("Enter the rise and run you measured."),
      ).toBeInTheDocument();
    }
  });
});
