import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// ============================================================
// OWNER DIRECTIVE (2026-12-17): every material price comes from the
// price book; the NG cement price is NGN 13,000 per 50 kg bag.
// ============================================================

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: { id: "test-user" },
    isAdmin: true,
    isPaid: true,
    loading: false,
  })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/rewards", () => ({ trackBuildToRoofRewards: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));
// NG market
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: vi.fn(() => "NGN"),
  useMarket: vi.fn(() => ({
    market: "NG",
    marketCode: "NG",
    marketName: "Nigeria",
    currency: "NGN",
    currencySymbol: "₦",
    setMarket: vi.fn(),
  })),
  useProjectLocationCurrency: vi.fn(() => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  })),
}));
vi.mock("@/lib/estimation/structural-market", () => ({
  resolveMarketCement: vi.fn().mockResolvedValue(null),
  resolveMarketSandM3: vi.fn().mockResolvedValue(null),
  resolveMarketRebar: vi.fn().mockResolvedValue({
    overrides: {},
    unresolved: ["12mm", "16mm", "20mm", "25mm"],
  }),
}));

const resolveBuildToRoofBookPrices = vi.fn();
vi.mock("@/lib/estimation/build-to-roof-price-book", () => ({
  resolveBuildToRoofBookPrices: (...a: unknown[]) =>
    resolveBuildToRoofBookPrices(...a),
}));

import BuildToRoofEstimator from "./BuildToRoofEstimator";

function openPrices() {
  render(
    <MemoryRouter>
      <BuildToRoofEstimator />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
}

describe("BuildToRoofEstimator NG prices come from the price book", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    window.confirm = vi.fn().mockReturnValue(true);
  });

  it("fills the price fields from the NG book, cement at NGN 13,000", async () => {
    resolveBuildToRoofBookPrices.mockResolvedValue({
      prices: { cement_per_bag: 13000, block_per_piece: 850 },
      missing: ["granite_per_m3"],
    });
    openPrices();
    await waitFor(
      () =>
        expect(
          screen.getByText(/Cement: ₦13,000 per 50 kg bag/i),
        ).toBeTruthy(),
      { timeout: 4000 },
    );
    expect(resolveBuildToRoofBookPrices).toHaveBeenCalledWith("NG");
    // The book's block price (not the 800 reference) is what the form uses.
    // The fields fill in a render after the cement note appears, so wait for
    // them too; reading them at once raced on a loaded CI runner.
    await waitFor(
      () => {
        expect(screen.getByDisplayValue("850")).toBeTruthy();
        expect(screen.getAllByDisplayValue("13000").length).toBeGreaterThan(0);
      },
      { timeout: 4000 },
    );
    // materials the book lacks are named, not passed off as book prices
    expect(screen.getByText(/Not in the price book yet.*granite per m3/i)).toBeTruthy();
  });

  it("says so when the price book cannot be loaded", async () => {
    resolveBuildToRoofBookPrices.mockRejectedValue(new Error("offline"));
    openPrices();
    await waitFor(
      () =>
        expect(
          screen.getByText(/NG price book could not be loaded/i),
        ).toBeTruthy(),
      { timeout: 4000 },
    );
  });
});
