/**
 * The working printed under an "All units" answer, and the home converter's
 * result line, name units the way they are written on a drawing.
 *
 * Hand-worked:
 *   1 m² = 1 / 0.09290304 = 10.76391042 ft²
 *   20 L / 4.54609 = 4.3994 imperial gallons (1 L = 0.2199... imp gal)
 *   25 MPa = 25,000,000 / 6,894.757293 = 3,625.9434 psi (1 MPa = 145.0377 psi)
 *   1 t / 50 kg = 20 cement bags
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";
import {
  UNIVERSAL_UNITS,
  convertUniversal,
  unitShort,
} from "@/lib/convert/units";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function open() {
  render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name: /^All units$/i }));
}
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const set = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });
const convert = (amount: string, from: string, to: string) => {
  set(byId("all-amount"), amount);
  set(byId("all-from"), from);
  set(byId("all-to"), to);
};
const page = () => document.body.textContent ?? "";

describe("UnitConverter: the working names units by symbol", () => {
  it("writes m² and ft², not m2 and ft2", () => {
    open();
    convert("1", "area-m2", "area-ft2");
    expect(page()).toContain("1 m² = 10.76391042 ft²");
    expect(page()).not.toMatch(/1 m2 = /);
  });

  it("names the imperial gallon the way a builder writes it", () => {
    open();
    convert("20", "vol-l", "vol-gal-imp");
    expect(page()).toMatch(/1 L = 0\.2199\d* imp gal/);
    expect(page()).not.toMatch(/gal imp/);
  });

  it("keeps the capitals in MPa and names psi", () => {
    open();
    convert("25", "press-mpa", "press-psi");
    expect(page()).toMatch(/1 MPa = 145\.0377\d* psi/);
    expect(page()).not.toMatch(/1 mpa = /);
  });

  it("calls a 50 kg bag a bag, not bag50", () => {
    open();
    convert("1", "mass-tonne", "mass-bag50");
    expect(page()).toContain("1 t = 20 bags (50 kg)");
    expect(page()).not.toMatch(/bag50/);
  });
});

describe("unit symbols", () => {
  it("never prints an identifier with its separators left in", () => {
    for (const unit of UNIVERSAL_UNITS) {
      const short = unitShort(unit);
      expect(short, unit.id).not.toBe("");
      // m2, ft3, kgfcm2, bag50, "gal imp": identifiers, not symbols.
      expect(short, unit.id).not.toMatch(/^[a-z]+\d+$/);
      expect(short, unit.id).not.toMatch(/^(gal|ton|barrel|plot) /);
    }
  });

  it("gives every unit its own symbol, so kilonewtons are not knots", () => {
    const seen = new Map<string, string>();
    for (const unit of UNIVERSAL_UNITS) {
      const short = unitShort(unit);
      expect(seen.get(short), `${unit.id} and ${seen.get(short)}`).toBe(
        undefined,
      );
      seen.set(short, unit.id);
    }
  });

  it("uses the symbols in the engine's own explanation", () => {
    expect(convertUniversal(1, "force-kn", "force-kgf").explanation).toMatch(
      /^1 kN = 101\.9716\d* kgf$/,
    );
    expect(convertUniversal(1, "speed-kn", "speed-kmh").explanation).toBe(
      "1 kn = 1.852 km/h",
    );
  });
});
