/**
 * Behavioural tests for the overhead water tank staging page: a visitor enters
 * the site's soil bearing and wind speed, picks a tank, a height in feet and a
 * frame material, and reads the loads and bill. Worked for a 5,000 L tank:
 *   tank D = ∛(4 × 5 / (π × 1.15)) = 1.77 m, H = 20 / (π × 1.77²) = 2.03 m
 *   deck base = 1.77 + 0.3 = 2.07 m; 7 joists × 2.07 = 14.5 m × 7.5 kg/m
 *     + 14 boards × 2.07 = 29.0 m × 0.15 × 0.025 × 600 → 108.75 + 65.25 = 174 kg
 *   shell = 5,000 × 0.032 = 160 kg; dead load = 5,000 + 160 + 174 = 5,334 kg
 *   20 ft = 6.096 m; q = 0.613 × 30² = 552 Pa;
 *   wind = 552 × (0.8 × 1.77 × 2.03 + 2.0 × 2.07 × 6.096 × 0.2) = 4.37 kN
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

import WaterTowerEstimator from "@/pages/WaterTowerEstimator";

const page = () => document.body.textContent ?? "";
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function renderWithSite() {
  render(
    <MemoryRouter>
      <WaterTowerEstimator />
    </MemoryRouter>,
  );
  type(/Allowable soil bearing/, "150");
  type(/Basic wind speed/, "30");
}

describe("Water tower staging: what a visitor sees", () => {
  it("asks for the site's soil and wind before showing any figures", () => {
    render(
      <MemoryRouter>
        <WaterTowerEstimator />
      </MemoryRouter>,
    );
    expect(page()).toMatch(/Two site values are needed first/);
    type(/Allowable soil bearing/, "150");
    // One value alone is still not enough.
    expect(page()).toMatch(/Two site values are needed first/);
    expect(page()).not.toMatch(/Dead Load \(Water/);
  });

  it("weighs a 5,000 L tank on a 20 ft steel tower", () => {
    renderWithSite();
    expect(page()).toMatch(/5\.33 t/);
    expect(page()).toMatch(/5,334 kg/);
    expect(page()).toMatch(/4\.37 kN wind/);
    expect(page()).toMatch(/20 ft\(6\.1 m\)/);
  });

  it("draws the build sequence in metres, not the feet typed", () => {
    renderWithSite();
    // 20 ft = 6.1 m: two 3 m bracing tiers, not 20 / 3 = 7.
    expect(page()).toMatch(/2 bracing tiers/);
    expect(page()).toMatch(/Sequence shown for a steel frame at 6\.1 m/);
    expect(page()).not.toMatch(/frame at 20 m/);
  });

  it("adds the extra water when the visitor picks a 10,000 L tank", () => {
    renderWithSite();
    type(/^Tank Capacity/, "10000");
    // 10,000 L water + 320 kg shell + deck on a 2.53 m base: over 10.3 t
    const tonnes = Number(page().match(/Deck\)(\d+\.\d\d) t/)?.[1]);
    expect(tonnes).toBeGreaterThan(10.3);
    expect(page()).toMatch(/10,000 Liters/);
  });

  it("switches the bill to concrete columns and market-sized cement bags", () => {
    renderWithSite();
    fireEvent.click(
      screen.getByRole("button", { name: /Reinforced Concrete/ }),
    );
    expect(page()).toMatch(/Reinforced Concrete Volume/);
    // Nigeria buys 50 kg bags.
    expect(page()).toMatch(/50kg\s*bags/);
  });
});
