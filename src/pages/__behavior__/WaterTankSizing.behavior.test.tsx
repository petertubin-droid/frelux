import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WaterTankSizing from "@/pages/WaterTankSizing";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Water tank sizing, as a visitor uses it, against figures worked by hand.
 *
 * Default: rectangular 2 × 1.5 × 1 m = 3 m³ = 3,000 L. Five people at
 * 120 L/day for 2 days need 1,200 L: surplus 1,800 L, the tank covers
 * 3,000 ÷ 600 = 5 days.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <WaterTankSizing />
    </MemoryRouter>,
  );
}

const field = (label: string) =>
  screen.getByText(label).closest("label")!.querySelector("input, select") as
    HTMLInputElement | HTMLSelectElement;
const set = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const stat = (label: string) =>
  screen.getByText(label, { selector: "p" }).nextElementSibling as HTMLElement;

describe("Water Tank Sizing, worked by hand", () => {
  it("the default 2 × 1.5 × 1 m tank holds 3,000 L and covers 5 days", () => {
    renderPage();
    expect(stat("Capacity")).toHaveTextContent("3000 litres");
    expect(stat("Requirement")).toHaveTextContent("1200 litres");
    expect(stat("Surplus")).toHaveTextContent("1800 litres");
    expect(stat("Covers")).toHaveTextContent("5.00 days");
    expect(
      screen.getByText("The tank covers the storage period."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Requirement = 5 people x 120 L/day x 2 days = 1200 litres",
      ),
    ).toBeInTheDocument();
  });

  it("warns when a larger household outgrows the tank", () => {
    renderPage();
    // 12 people × 150 L × 3 days = 5,400 L against 3,000 L.
    set("Occupants", "12");
    set("Litres per person per day", "150");
    set("Days of storage", "3");
    expect(stat("Requirement")).toHaveTextContent("5400 litres");
    expect(stat("Surplus")).toHaveTextContent("-2400 litres");
    // 3,000 ÷ 1,800 a day = 1.67 days.
    expect(stat("Covers")).toHaveTextContent("1.67 days");
    expect(
      screen.getByText("The tank falls short of the storage period."),
    ).toBeInTheDocument();
  });

  it("a cylindrical tank asks only for its diameter: π/4 × 1.5² × 1 = 1,767 L", () => {
    renderPage();
    set("Shape", "cylindrical");
    expect(screen.queryByText("Internal length (m)")).not.toBeInTheDocument();
    expect(screen.queryByText("Internal width (m)")).not.toBeInTheDocument();
    expect(stat("Capacity")).toHaveTextContent("1767 litres");
    set("Internal diameter (m)", "2");
    // π × 1 × 1 = 3.1416 m³.
    expect(stat("Capacity")).toHaveTextContent("3142 litres");
  });

  it("a rectangular tank hides the diameter it does not use", () => {
    renderPage();
    expect(screen.queryByText("Internal diameter (m)")).not.toBeInTheDocument();
    expect(screen.getByText("Internal length (m)")).toBeInTheDocument();
  });

  it("explains a blank dimension instead of showing a result", () => {
    renderPage();
    set("Internal height (m)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tank height must be greater than zero.",
    );
    expect(screen.queryByText("Capacity")).not.toBeInTheDocument();
    set("Internal height (m)", "1");
    set("Internal width (m)", "0");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "A rectangular tank needs its internal length and width.",
    );
  });
});
