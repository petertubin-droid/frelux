/**
 * Behavioural tests for the German floor (ground-bearing slab) takeoff. The
 * page is live: the visitor picks a plot or measures one, chooses layers and
 * mix, and reads what to buy. Worked by hand for a measured 10 × 10 m floor,
 * 150 mm hardcore, 50 mm blinding, 100 mm slab, 1:2:4, 5% allowance:
 *   slab 10 m³ × 1.05 = 10.5 m³ wet × 1.54 = 16.17 m³ dry ÷ 7 parts
 *   cement 2.31 m³ ÷ (50 / 1440) = 66.5 → 67 bags of 50 kg (NG)
 *                  ÷ (25 / 1440) = 133.1 → 134 bags of 25 kg (UK)
 *   sand 16.17 × 2/7 = 4.62 + blinding 100 × 0.05 × 1.05 = 5.25 → 9.87 m³
 *   aggregate 16.17 × 4/7 = 9.24 m³
 *   hardcore 15 m³ × 1.25 loose × 1.05 = 19.69 m³
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import GermanFloorCalculator from "@/pages/GermanFloorCalculator";

const results = () =>
  (
    screen.getByRole("region", { name: /What to buy/i }).textContent ?? ""
  ).replace(/\u00a0/g, " ");

function measured10by10(market = "NG") {
  render(
    <MemoryRouter>
      <GermanFloorCalculator />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Market" }), {
    target: { value: market },
  });
  fireEvent.click(screen.getByRole("button", { name: /Measure it/i }));
  fireEvent.click(screen.getByRole("button", { name: /^Metres$/i }));
  const [length, width] = screen.getAllByRole("spinbutton");
  fireEvent.change(length, { target: { value: "10" } });
  fireEvent.change(width, { target: { value: "10" } });
}

describe("German floor: what a visitor sees", () => {
  it("buys cement, sand, granite and fill for a measured 10 × 10 m floor", () => {
    measured10by10();
    const text = results();
    expect(text).toMatch(/100 m² of floor at a 100 mm slab/);
    expect(text).toMatch(/67 50 kg bags of cement/);
    expect(text).toMatch(/16\.17 m³/);
    expect(text).toMatch(/9\.87 m³ of sharp sand/);
    expect(text).toMatch(/9\.24 m³/);
    expect(text).toMatch(/19\.69\s*m³/);
  });

  it("counts 25 kg bags for a UK floor", () => {
    measured10by10("UK");
    expect(results()).toMatch(/134 25 kg bags of cement/);
  });

  it("follows a thicker slab and a richer mix", () => {
    measured10by10();
    // Hardcore and slab both offer 150 mm; the slab row comes second.
    const slabButtons = screen.getAllByRole("button", { name: "150 mm" });
    fireEvent.click(slabButtons[slabButtons.length - 1]);
    fireEvent.click(screen.getByRole("radio", { name: /1:1\.5:3/ }));
    // 15 × 1.05 × 1.54 = 24.255 m³ dry ÷ 5.5 = 4.41 m³ → 127.0 → 128 bags
    expect(results()).toMatch(/128 50 kg bags of cement/);
    expect(results()).toMatch(/at a 150 mm slab/);
  });

  it("orders no fill when the visitor picks no hardcore", () => {
    measured10by10();
    fireEvent.click(screen.getByRole("button", { name: "None" }));
    expect(results()).toMatch(/0\s*m³ hardcore/i);
  });

  it("asks for the size instead of a zero takeoff when the width is cleared", () => {
    measured10by10();
    const [, width] = screen.getAllByRole("spinbutton");
    fireEvent.change(width, { target: { value: "" } });
    const region = screen.getByRole("region", { name: /What to buy/i });
    expect(
      within(region).getByText(/Enter the width of the floor/),
    ).toBeTruthy();
    expect(results()).not.toMatch(/bags of cement/);
  });
});
