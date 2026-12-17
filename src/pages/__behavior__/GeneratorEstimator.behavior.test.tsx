import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const market = vi.hoisted(() => ({ code: "NG" }));

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      marketCode: market.code,
      isNigeria: market.code === "NG",
    }),
  };
});

const queries = vi.hoisted(() => ({
  rules: [] as unknown[],
  prices: new Map<string, number>(),
}));

vi.mock("@/lib/estimation/queries", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/estimation/queries")>();
  const slugs = [
    "gen-unit-10kva",
    "gen-unit-20kva",
    "gen-unit-30kva",
    "gen-unit-50kva",
    "gen-ats",
    "gen-cable-per-m",
    "gen-battery",
  ];
  return {
    ...actual,
    fetchCalcRules: vi.fn(async () => ({ data: queries.rules, error: null })),
    fetchEstimationMaterials: vi.fn(async () => ({
      data: slugs.map((slug) => ({ id: `id-${slug}`, slug })),
      error: null,
    })),
    fetchMarketPriceBook: vi.fn(async () => ({
      byRef: new Map(
        [...queries.prices].map(([slug, p]) => [`id-${slug}`, p] as const),
      ),
    })),
  };
});

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: true })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/tools/AnimatedBuildSequence", () => ({
  default: () => null,
}));

import GeneratorEstimator from "@/pages/GeneratorEstimator";
import { fetchCalcRules, fetchMarketPriceBook } from "@/lib/estimation/queries";

async function renderPage() {
  render(
    <MemoryRouter>
      <GeneratorEstimator />
    </MemoryRouter>,
  );
  await waitFor(() => expect(fetchMarketPriceBook).toHaveBeenCalled());
  await waitFor(() => expect(fetchCalcRules).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
}

const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate estimate/i }));
const qty = (key: string) => screen.getByTestId(`qty-${key}`).textContent;
const page = () => document.body.textContent ?? "";

describe("Generator estimator: what a visitor sees", () => {
  beforeEach(() => {
    localStorage.clear();
    market.code = "NG";
    queries.rules = [];
    queries.prices = new Map();
  });
  afterEach(() => vi.clearAllMocks());

  it("bills two 30 kVA sets with one changeover switch and a battery each", async () => {
    await renderPage();
    fireEvent.change(field(/Generator size/), { target: { value: "30kva" } });
    type(/^Units/, "2");
    type(/cable run/, "15");
    calculate();
    expect(qty("generator")).toBe("2");
    expect(page()).toMatch(/Generator 30kva \(units\)/);
    // One ATS per installation, not per set.
    expect(qty("ats")).toBe("1");
    expect(qty("battery")).toBe("2");
    // 0% default route allowance: 15 m → 15 m
    expect(qty("cable")).toBe("15");
    // 30 kVA × 0.8 pf = 24 kW continuous
    expect(page()).toMatch(/24 kW continuous/);
  });

  it("adds the admin's cable allowance and rounds up to whole metres", async () => {
    queries.rules = [
      {
        rule_key: "gen_cable_waste_pct",
        rule_value: { value: 10 },
        is_active: true,
      },
    ];
    await renderPage();
    type(/cable run/, "12.3");
    calculate();
    // 12.3 × 1.10 = 13.53 → 14 m
    expect(qty("cable")).toBe("14");
  });

  it("drops the ATS and battery when the visitor unticks them", async () => {
    await renderPage();
    type(/cable run/, "10");
    fireEvent.click(screen.getByLabelText(/Include ATS/));
    fireEvent.click(screen.getByLabelText(/Include starting battery/));
    calculate();
    expect(screen.queryByTestId("qty-ats")).toBeNull();
    expect(screen.queryByTestId("qty-battery")).toBeNull();
  });

  it("prices the bill and adds a lump-sum labour figure", async () => {
    queries.prices = new Map([
      ["gen-unit-20kva", 2000000],
      ["gen-ats", 300000],
      ["gen-cable-per-m", 5000],
      ["gen-battery", 80000],
    ]);
    await renderPage();
    type(/cable run/, "10");
    fireEvent.change(field(/^Labour mode/), { target: { value: "lump_sum" } });
    type(/^Lump sum/, "150000");
    calculate();
    // 2,000,000 + 300,000 + 10 × 5,000 + 80,000 = 2,430,000; + 150,000 labour
    expect(page()).toMatch(/Complete estimate/);
    expect(page()).toMatch(/2,430,000/);
    expect(page()).toMatch(/2,580,000/);
  });

  it("marks a blank cable run incomplete instead of assuming a length", async () => {
    await renderPage();
    calculate();
    expect(qty("cable")).toBe("(provide measurement)");
    expect(page()).toMatch(/the engine will not assume a length/);
  });

  it("refuses a fractional number of sets", async () => {
    await renderPage();
    type(/^Units/, "1.5");
    calculate();
    expect(screen.getByRole("alert").textContent).toMatch(
      /Units must be a whole number from 1 to 20/,
    );
  });
});
