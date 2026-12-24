/**
 * Area, volume and weight conversions where a wrong answer costs money:
 * the two gallons, the three tons, tiny areas, and entries that must be
 * refused rather than guessed.
 *
 * Hand-worked:
 *   20 L / 4.54609 = 4.3994 imperial gallons; / 3.785411784 = 5.2834 US gal
 *   1 m³ = 35.3147 ft³ = 1.308 yd³
 *   1 short ton = 907.18474 kg; 1 long ton = 1016.0469088 kg
 *   1 t / 50 kg = 20 cement bags
 *   1 acre = 4046.8564 m²; 1 ha = 2.4711 acres
 *   1 mm² = 0.000001 m² (must not print as 0)
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function open(tab: RegExp) {
  render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name: tab }));
}
const set = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });
const pick = (label: string, value: string) =>
  set(screen.getByRole("combobox", { name: label }), value);
const liveBelow = (select: string) =>
  screen
    .getByRole("combobox", { name: select })
    .parentElement!.querySelector("[aria-live]")!.textContent;

describe("UnitConverter: volume", () => {
  const volResult = () => liveBelow("Volume to");
  const amount = (v: string) => set(document.getElementById("vol-amount")!, v);

  it("keeps the imperial and US gallon apart and names which one", () => {
    open(/^Volume$/i);
    expect(volResult()).toBe("4.3994 imp gal");
    pick("Volume to", "gal_us");
    expect(volResult()).toBe("5.2834 US gal");
    expect(volResult()).not.toMatch(/gal_/);
  });

  it("converts concrete volumes between m³, ft³ and yd³", () => {
    open(/^Volume$/i);
    amount("1");
    pick("Volume from", "m3");
    pick("Volume to", "ft3");
    expect(volResult()).toBe("35.3147 ft³");
    pick("Volume to", "yd3");
    expect(volResult()).toBe("1.308 yd³");
  });

  it("refuses negative, decimal-comma and empty volumes", () => {
    open(/^Volume$/i);
    amount("-5");
    expect(volResult()).toBe("Cannot be negative");
    amount("2,5");
    expect(volResult()).toBe("Use a point for decimals, e.g. 2.5");
    amount("");
    expect(volResult()).toBe("Enter a number");
    amount("0x10");
    expect(volResult()).toBe("Not a number");
  });
});

describe("UnitConverter: weight", () => {
  const massResult = () => liveBelow("Weight to");
  const amount = (v: string) => set(document.getElementById("mass-amount")!, v);

  it("tells the metric, short and long ton apart", () => {
    open(/^Weight$/i);
    expect(massResult()).toBe("1000 kg");
    pick("Weight from", "ton_us");
    expect(massResult()).toBe("907.1847 kg");
    pick("Weight from", "ton_imp");
    expect(massResult()).toBe("1016.0469 kg");
  });

  it("prints cement bags and tonnes by symbol, not record key", () => {
    open(/^Weight$/i);
    pick("Weight to", "bag50");
    expect(massResult()).toBe("20 bags (50 kg)");
    pick("Weight from", "kg");
    pick("Weight to", "tonne");
    amount("1,500");
    expect(massResult()).toBe("1.5 t");
    expect(massResult()).not.toMatch(/bag50|tonne|ton_/);
  });

  it("keeps a gram in tonnes instead of rounding it to 0", () => {
    open(/^Weight$/i);
    pick("Weight from", "g");
    pick("Weight to", "tonne");
    expect(massResult()).toBe("0.000001 t");
  });

  it("refuses negative and non-numeric weights", () => {
    open(/^Weight$/i);
    amount("-1");
    expect(massResult()).toBe("Cannot be negative");
    amount("1.2.3");
    expect(massResult()).toBe("Not a number");
  });
});

describe("UnitConverter: area", () => {
  const areaResult = () => liveBelow("Area to");
  const amount = (v: string) => set(screen.getByLabelText("Area value"), v);

  it("converts land units both ways", () => {
    open(/Area/i);
    amount("1");
    pick("Area from", "acre");
    pick("Area to", "m2");
    expect(areaResult()).toBe("4046.8564 m²");
    pick("Area from", "hectare");
    pick("Area to", "acre");
    expect(areaResult()).toBe("2.4711 acres");
  });

  it("does not round a square millimetre away", () => {
    open(/Area/i);
    amount("1");
    pick("Area from", "mm2");
    pick("Area to", "m2");
    expect(areaResult()).toBe("0.000001 m²");
  });

  it("refuses a negative or comma-decimal area", () => {
    open(/Area/i);
    amount("-10");
    expect(areaResult()).toBe("Cannot be negative");
    amount("1,5");
    expect(areaResult()).toBe("Use a point for decimals, e.g. 2.5");
  });
});
