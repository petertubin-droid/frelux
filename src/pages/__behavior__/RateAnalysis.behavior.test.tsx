/**
 * Behavioural tests for the rate analysis page.
 *
 * Hand-worked (overheads on the direct cost, profit on direct + overheads):
 *   opening figures: direct 1200 + 400 + 100 = 1700, overheads 10% = 170,
 *     profit 10% of 1870 = 187, rate 2057.00, 1 unit = 2057.00
 *   12.5 m² at 15% / 5%: overheads 255, profit 5% of 1955 = 97.75,
 *     rate 2052.75, total 2052.75 x 12.5 = 25,659.375 -> 25659.38
 *   material 33.333, nothing else, 0% / 0%, 3 units: printed rate 33.33,
 *     total 33.33 x 3 = 99.99 (the unrounded rate gave 100.00)
 *   labour typed as 0: direct 1300, overheads 130, profit 143, rate 1573.00
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RateAnalysis from "@/pages/RateAnalysis";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <RateAnalysis />
    </MemoryRouter>,
  );
}

// Overheads and Profit carry a FieldHelper, whose summary joins the label.
function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function stat(label: string): string {
  const tile = screen.getByText(label, { selector: "p" }).parentElement!;
  return within(tile).getAllByText(/.+/, { selector: "span" })[0].textContent!;
}

const result = () => screen.queryByRole("heading", { name: "Result" });

describe("rate analysis page, behaviour", () => {
  it("builds the opening rate up and prints the derivation", () => {
    renderPage();
    expect(stat("Direct cost")).toBe("1700.00");
    expect(stat("Overheads")).toBe("170.00");
    expect(stat("Profit")).toBe("187.00");
    expect(stat("Rate")).toBe("2057.00");
    expect(stat("Total")).toBe("2057.00");
    expect(
      screen.getByText("Direct = material 1200 + labour 400 + plant 100 = 1700"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Profit = 10 percent of (1700 + 170) = 187"),
    ).toBeInTheDocument();
  });

  it("prices a fractional quantity at new overhead and profit percentages", () => {
    renderPage();
    set(/^Overheads/, "15");
    set(/^Profit/, "5");
    set(/^Quantity/, "12.5");
    expect(stat("Overheads")).toBe("255.00");
    expect(stat("Profit")).toBe("97.75");
    expect(stat("Rate")).toBe("2052.75");
    expect(stat("Total")).toBe("25659.38");
  });

  it("totals the quantity at the rate it prints", () => {
    renderPage();
    set(/^Material/, "33.333");
    set(/^Labour/, "0");
    set(/^Plant/, "0");
    set(/^Overheads/, "0");
    set(/^Profit/, "0");
    set(/^Quantity/, "3");
    expect(stat("Rate")).toBe("33.33");
    expect(stat("Total")).toBe("99.99");
    expect(
      screen.getByText("Rate = 33.33 per unit, and 3 units = 99.99"),
    ).toBeInTheDocument();
  });

  it("asks for a cleared labour box instead of pricing it at zero", () => {
    renderPage();
    set(/^Labour/, "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the labour per unit (0 if there is none).",
    );
    expect(result()).toBeNull();
    set(/^Labour/, "0");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(stat("Direct cost")).toBe("1300.00");
    expect(stat("Rate")).toBe("1573.00");
  });

  it("names every cleared box, percentages included", () => {
    renderPage();
    set(/^Overheads/, "");
    set(/^Quantity/, "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the overheads percentage, quantity (0 if there is none).",
    );
    expect(result()).toBeNull();
  });

  it("refuses negative costs, a zero quantity and a rate with no cost", () => {
    renderPage();
    set(/^Plant/, "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Plant cannot be negative.",
    );
    set(/^Plant/, "100");
    set(/^Quantity/, "0");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Quantity must be greater than zero.",
    );
    set(/^Quantity/, "1");
    set(/^Material/, "0");
    set(/^Labour/, "0");
    set(/^Plant/, "0");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a material, labour or plant cost.",
    );
    expect(result()).toBeNull();
  });
});
