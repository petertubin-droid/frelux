/**
 * Behavioural tests for the steel unit converter page.
 *
 * Hand-worked on the exact definitions (1 ft = 0.3048 m, 1 lb = 0.45359237 kg,
 * carbon steel 7,850 kg/m³):
 *   12.7 mm (1/2 in) plate: 12.7 / 1000 x 7850 = 99.695 kg/m²
 *     per ft²: 99.695 x 0.09290304 / 0.45359237 = 20.419 lb/ft²
 *     (steel tables: 1/2 in plate 20.42 lb/ft²)
 *   W8x31: 31 lb/ft x 0.45359237 / 0.3048 = 46.133 kg/m
 *   100 kg/m x 0.3048 / 0.45359237 = 67.197 lb/ft
 *   20 m / 0.3048 = 65.617 ft;  40 ft x 0.3048 = 12.192 m
 *   50 kg / 0.45359237 = 110.231 lb;  100 lb x 0.45359237 = 45.359 kg
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SteelUnitConverter from "@/pages/SteelUnitConverter";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <SteelUnitConverter />
    </MemoryRouter>,
  );
}

function tile(label: string): HTMLElement {
  return screen.getByText(label, { selector: "p" }).parentElement!;
}

function stat(label: string): string {
  return within(tile(label)).getAllByText(/.+/, { selector: "span" })[0]
    .textContent!;
}

function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("steel unit converter page, behaviour", () => {
  it("weighs half-inch plate per square metre and per square foot", () => {
    renderPage();
    set(/^Plate thickness/, "12.7");
    expect(stat("Plate per m²")).toBe("99.695");
    expect(stat("Plate per ft²")).toBe("20.419");
    expect(tile("Plate per ft²")).toHaveTextContent("lb/ft²");
  });

  it("converts section mass both ways", () => {
    renderPage();
    set(/^Mass per foot/, "31");
    set(/^Mass per metre/, "100");
    expect(stat("lb/ft in kg/m")).toBe("46.133");
    expect(stat("kg/m in lb/ft")).toBe("67.197");
  });

  it("converts lengths and masses on the exact definitions", () => {
    renderPage();
    set(/^Length \(m\)/, "20");
    set(/^Length \(ft\)/, "40");
    set(/^Mass \(kg\)/, "50");
    set(/^Mass \(lb\)/, "100");
    expect(stat("m in ft")).toBe("65.617");
    expect(stat("ft in m")).toBe("12.192");
    expect(stat("kg in lb")).toBe("110.231");
    expect(stat("lb in kg")).toBe("45.359");
  });

  it("keeps the page up while the plate thickness is cleared and retyped", () => {
    renderPage();
    set(/^Plate thickness/, "");
    expect(stat("Plate per m²")).toBe("Enter a number");
    expect(tile("Plate per m²")).not.toHaveTextContent("kg/m²");
    // the other conversions still work
    expect(stat("kg/m in lb/ft")).toBe("67.197");
    set(/^Plate thickness/, "6");
    expect(stat("Plate per m²")).toBe("47.100");
    expect(stat("Plate per ft²")).toBe("9.647");
  });

  it("refuses a zero or negative plate instead of crashing", () => {
    renderPage();
    set(/^Plate thickness/, "0");
    expect(stat("Plate per m²")).toBe("Enter a thickness above 0");
    set(/^Plate thickness/, "-5");
    expect(stat("Plate per ft²")).toBe("Enter a thickness above 0");
  });

  it("does not print 0.000 for a blank box or convert a negative mass", () => {
    renderPage();
    set(/^Mass \(kg\)/, "");
    set(/^Length \(ft\)/, "-3");
    expect(stat("kg in lb")).toBe("Enter a number");
    expect(stat("ft in m")).toBe("Cannot be negative");
    expect(screen.queryByText("0.000")).toBeNull();
  });
});
