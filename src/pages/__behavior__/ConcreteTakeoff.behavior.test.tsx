/**
 * Behavioural tests for the concrete takeoff: a visitor enters an element,
 * picks a mix and an allowance, adds a bar schedule, and reads the volumes,
 * whole bags and steel weight back. Expected figures are worked by hand from
 * the engine's published constants (1.54 dry factor, 1440 kg/m³ cement,
 * 0.006165 d² kg/m).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/useTemplates", () => ({
  useUserTemplates: vi.fn(() => ({ templates: [], loading: false })),
}));
vi.mock("@/components/tools/AnimatedBuildSequence", () => ({
  default: () => null,
}));

import { ConcreteTakeoffCalculator } from "@/pages/StructuralCalculator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";
import { CONCRETE_DRY_VOLUME_FACTOR } from "@/lib/estimation/site-conditions";

const renderCalculator = () =>
  render(
    <MemoryRouter>
      <ConcreteTakeoffCalculator />
    </MemoryRouter>,
  );

const setText = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), {
    target: { value },
  });
const setNumber = (name: string | RegExp, value: string) =>
  fireEvent.change(screen.getByRole("spinbutton", { name }), {
    target: { value },
  });
const calculate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate concrete takeoff/i }),
  );

/** The value printed under a schedule card's label. */
const card = (label: string) => {
  const el = screen.getByText(label, { selector: "p" });
  return el.nextElementSibling?.textContent ?? "";
};

function slab(l = "5", w = "4", d = "0.15") {
  setText("Slab length", l);
  setText("Slab width", w);
  setText("Slab thickness", d);
}

describe("Concrete takeoff: what a visitor sees", () => {
  beforeEach(() => publishEntitlement({ isPaid: true, isAdmin: false }));
  afterEach(() => resetEntitlement());

  it("uses the 1.54 dry volume factor the figures below are worked from", () => {
    expect(CONCRETE_DRY_VOLUME_FACTOR).toBe(1.54);
  });

  it("splits a 1:2:4 slab into cement bags, sand and aggregate", () => {
    renderCalculator();
    slab();
    calculate();
    // 5 × 4 × 0.15 = 3 m³ wet → 4.62 m³ dry.
    expect(card("Wet slab volume")).toBe("3.000 m³");
    // Cement 4.62 / 7 = 0.66 m³ ÷ (50/1440) = 19.01 → 20 whole bags.
    expect(card("Cement")).toBe("20 whole 50 kg bags");
    expect(card("Sand")).toBe("1.320 m³");
    expect(card("Coarse aggregate")).toBe("2.640 m³");
    expect(card("Rebar weight")).toMatch(/Not calculated/);
  });

  it("adds the allowance to the volume and to the bags", () => {
    renderCalculator();
    slab();
    setNumber("Additional concrete allowance (%)", "10");
    calculate();
    expect(card("Wet volume with allowance")).toBe("3.300 m³");
    // 3.3 × 1.54 / 7 ÷ 0.034722 = 20.9 → 21.
    expect(card("Cement")).toBe("21 whole 50 kg bags");
  });

  it("needs fewer bags for a leaner 1:3:6 mix", () => {
    renderCalculator();
    slab();
    fireEvent.change(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
      { target: { value: "1:3:6" } },
    );
    calculate();
    // 4.62 / 10 = 0.462 m³ ÷ 0.034722 = 13.3 → 14.
    expect(card("Cement")).toBe("14 whole 50 kg bags");
    expect(card("Sand")).toBe("1.386 m³");
    expect(card("Coarse aggregate")).toBe("2.772 m³");
  });

  it("counts twice the bags when the bag is half the size", () => {
    renderCalculator();
    slab();
    setNumber("Cement bag size (kg)", "25");
    calculate();
    // 0.66 m³ ÷ (25/1440) = 38.02 → 39.
    expect(card("Cement")).toBe("39 whole 25 kg bags");
  });

  it("reads imperial dimensions typed with their units", () => {
    renderCalculator();
    // 20 ft × 10 ft × 6 in = 100 ft³ = 2.832 m³.
    slab("20 ft", "10 ft", "6 in");
    calculate();
    expect(card("Wet slab volume")).toBe("2.832 m³");
  });

  it("weighs the steel from the engineer's bar schedule only", () => {
    renderCalculator();
    slab();
    fireEvent.click(screen.getByRole("button", { name: /Add bar group/i }));
    fireEvent.change(screen.getByLabelText("Schedule label 1"), {
      target: { value: "B1" },
    });
    setNumber("Bar diameter (mm) 1", "12");
    setNumber("Bar count 1", "10");
    setNumber("Length per bar (m) 1", "12");
    calculate();
    // 120 m × 0.006165 × 12² = 106.53 kg.
    expect(card("Rebar weight")).toBe("106.53 kg (0.1065 t)");
  });

  it("refuses a bar group without a label", () => {
    renderCalculator();
    slab();
    fireEvent.click(screen.getByRole("button", { name: /Add bar group/i }));
    setNumber("Bar diameter (mm) 1", "12");
    setNumber("Bar count 1", "4");
    setNumber("Length per bar (m) 1", "3");
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Rebar row 1 needs a label.",
    );
    expect(screen.queryByText("Wet slab volume")).toBeNull();
  });

  it("refuses an allowance over 100%", () => {
    renderCalculator();
    slab();
    setNumber("Additional concrete allowance (%)", "150");
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /allowance must be between 0% and 100%/,
    );
  });

  it("names a missing dimension instead of calculating", () => {
    renderCalculator();
    setText("Slab length", "5");
    setText("Slab width", "4");
    calculate();
    // The field notice points at the box; the amber block says why.
    expect(screen.getByTestId("missing-fields-notice")).toHaveTextContent(
      /Concrete depth/,
    );
    expect(
      screen
        .getAllByRole("alert")
        .some((a) => /^Depth:/.test(a.textContent ?? "")),
    ).toBe(true);
    expect(screen.queryByText("Wet slab volume")).toBeNull();
  });

  it("relabels the dimensions for a column and labels the result", () => {
    renderCalculator();
    fireEvent.change(
      screen.getByRole("combobox", { name: "Concrete element type" }),
      { target: { value: "column" } },
    );
    setText("Column height", "3");
    setText("Column side A", "0.3");
    setText("Column side B", "0.3");
    calculate();
    expect(card("Wet column volume")).toBe("0.270 m³");
  });
});

describe("Concrete takeoff: a free visitor", () => {
  afterEach(() => resetEntitlement());

  it("sees the preview lines and the plan panel, with no PDF export", () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    renderCalculator();
    slab();
    calculate();
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeNull();
  });

  it("gets the PDF export on a plan", () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    renderCalculator();
    slab();
    calculate();
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeInTheDocument();
  });
});
