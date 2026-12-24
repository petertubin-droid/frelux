/**
 * All units tab: conversions that cross from one kind of measurement to
 * another. Each crossing needs an assumption (a square, a cube, a layer
 * depth or a density); the page must state it, and must refuse when the
 * figure it needs is missing rather than guess.
 *
 * Hand-worked:
 *   12 ft = 3.6576 m; as a square 3.6576² = 13.37803776 m²
 *   100 m² as a square -> side √100 = 10 m
 *   2 m as a cube -> 2³ = 8 m³; 1,000 L = 1 m³ -> side 1 m
 *   50 m² × 0.1 m deep = 5 m³; × 0.15 m = 7.5 m³; 5 m³ / 0.1 m = 50 m²
 *   20 t sand at 1,600 kg/m³ = 20,000 / 1,600 = 12.5 m³
 *   2 m³ at 2,400 kg/m³ = 4,800 kg = 4.8 t
 *   area -> weight has no volume, so it is refused and no density is asked for
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function openAllUnits() {
  render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name: /^All units$/i }));
}
const set = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });
const amount = (v: string) => set(document.getElementById("all-amount")!, v);
const from = (id: string) => set(document.getElementById("all-from")!, id);
const to = (id: string) => set(document.getElementById("all-to")!, id);
const result = () => {
  let box: HTMLElement | null = document.getElementById("all-to");
  while (box && !box.querySelector("[aria-live]")) box = box.parentElement;
  return box!.querySelector("[aria-live]")!.textContent;
};
const convert = (a: string, f: string, t: string) => {
  amount(a);
  from(f);
  to(t);
};

describe("UnitConverter: all units, crossing dimensions", () => {
  it("treats a length as the side of a square, and says so", () => {
    openAllUnits();
    convert("12", "len-ft", "area-m2");
    expect(result()).toBe("13.378");
    expect(
      screen.getByText(/Treated as a square: area = length x length/),
    ).toBeInTheDocument();
    convert("100", "area-m2", "len-m");
    expect(result()).toBe("10");
    expect(
      screen.getByText(/length = square root of area/),
    ).toBeInTheDocument();
  });

  it("treats a length as the side of a cube, both ways", () => {
    openAllUnits();
    convert("2", "len-m", "vol-m3");
    expect(result()).toBe("8");
    expect(screen.getByText(/Treated as a cube/)).toBeInTheDocument();
    convert("1000", "vol-l", "len-m");
    expect(result()).toBe("1");
  });

  it("turns area into volume through the layer depth and back", () => {
    openAllUnits();
    convert("50", "area-m2", "vol-m3");
    const depth = screen.getByLabelText(/Depth of the layer \(m\)/);
    expect(result()).toBe("5");
    expect(screen.getByText(/Depth used: 0\.1 m/)).toBeInTheDocument();
    set(depth, "0.15");
    expect(result()).toBe("7.5");
    convert("5", "vol-m3", "area-m2");
    set(screen.getByLabelText(/Depth of the layer/), "0.1");
    expect(result()).toBe("50");
  });

  it("refuses area to volume with no depth instead of guessing", () => {
    openAllUnits();
    convert("50", "area-m2", "vol-m3");
    for (const bad of ["0", "", "-0.1"]) {
      set(screen.getByLabelText(/Depth of the layer/), bad);
      expect(result()).toBe("n/a");
      expect(
        screen.getByText("Add a depth to convert between area and volume."),
      ).toBeInTheDocument();
    }
  });

  it("weighs a volume through the density, both ways", () => {
    openAllUnits();
    convert("20", "mass-tonne", "vol-m3");
    expect(result()).toBe("12.5");
    expect(screen.getByText(/Density used: 1,?600 kg\/m³/)).toBeInTheDocument();
    convert("2", "vol-m3", "mass-tonne");
    set(screen.getByLabelText(/Density \(kg per m³\)/), "2400");
    expect(result()).toBe("4.8");
    set(screen.getByLabelText(/Density \(kg per m³\)/), "");
    expect(result()).toBe("n/a");
    expect(
      screen.getByText("Add a density to convert between volume and weight."),
    ).toBeInTheDocument();
  });

  it("refuses area or length to weight and does not ask for a density it cannot use", () => {
    openAllUnits();
    for (const f of ["area-m2", "len-m"]) {
      convert("100", f, "mass-kg");
      expect(result()).toBe("n/a");
      expect(
        screen.getByText(/Weight conversions need a volume first/),
      ).toBeInTheDocument();
      expect(
        screen.queryByLabelText(/Density \(kg per m³\)/),
      ).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/^Material$/)).not.toBeInTheDocument();
      expect(
        screen.getByText(/need a volume and a density between them/),
      ).toHaveTextContent(
        f === "area-m2" ? "Weight and area" : "Weight and length",
      );
    }
  });

  it("refuses unrelated kinds such as pressure to length", () => {
    openAllUnits();
    const pressure = Array.from(
      (document.getElementById("all-from") as HTMLSelectElement).options,
    ).find((o) => o.value.startsWith("press-"))!.value;
    convert("10", pressure, "len-m");
    expect(result()).toBe("n/a");
    expect(screen.getByText(/Pick units of the same kind/)).toBeInTheDocument();
    to("mass-kg");
    expect(result()).toBe("n/a");
    expect(
      screen.queryByText(/need a volume and a density between them/),
    ).not.toBeInTheDocument();
  });
});
