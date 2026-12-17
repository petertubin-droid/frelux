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
    "dpc-per-meter",
    "dpm-per-m2",
    "waterproofing-cementitious-coating",
    "bituminous-membrane-roll",
    "waterproofing-tape",
  ];
  return {
    ...actual,
    fetchCalcRules: vi.fn(async () => ({ data: queries.rules, error: null })),
    fetchEstimationMaterials: vi.fn(async () => ({
      data: slugs.map((slug) => ({ id: `id-${slug}`, slug })),
      error: null,
    })),
    fetchMarketRoleMappings: vi.fn(async () => []),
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

import WaterproofingEstimator from "@/pages/WaterproofingEstimator";
import { fetchCalcRules, fetchMarketPriceBook } from "@/lib/estimation/queries";

const rule = (rule_key: string, value: number) => ({
  rule_key,
  rule_value: { value },
  is_active: true,
});

async function renderPage() {
  render(
    <MemoryRouter>
      <WaterproofingEstimator />
    </MemoryRouter>,
  );
  await waitFor(() => expect(fetchMarketPriceBook).toHaveBeenCalled());
  await waitFor(() => expect(fetchCalcRules).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const metric = () => {
  fireEvent.click(screen.getByRole("button", { name: "Metres" }));
  fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
};
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate estimate/i }));
const qty = (key: string) => screen.getByTestId(`qty-${key}`).textContent;
const page = () => document.body.textContent ?? "";

function zeroAll() {
  for (const l of [
    /^DPC run length/,
    /^DPM membrane area/,
    /^Wet-area floor area/,
    /^Wet-area wall splash area/,
    /^Wet-area perimeter for tape/,
    /^Terrace \/ roof treatment area/,
  ])
    type(l, "0");
}

describe("Waterproofing estimator: what a visitor sees", () => {
  beforeEach(() => {
    localStorage.clear();
    market.code = "NG";
    queries.rules = [
      rule("dpc_overlap_pct", 10),
      rule("tape_overlap_pct", 5),
      rule("coats_wet_floor", 2),
      rule("coats_wet_wall", 2),
      rule("coats_terrace", 2),
      rule("cementitious_coverage_m2_per_bag", 4),
      rule("membrane_roll_coverage_m2", 8.5),
    ];
    queries.prices = new Map();
  });
  afterEach(() => vi.clearAllMocks());

  it("buys DPC, DPM, tape and two-layer terrace rolls from measured runs", async () => {
    await renderPage();
    metric();
    zeroAll();
    type(/^DPC run length/, "40");
    type(/^DPM membrane area/, "55.5");
    type(/^Wet-area perimeter for tape/, "18");
    type(/^Terrace \/ roof treatment area/, "30");
    calculate();
    // 40 × 1.10 = 44 m; 55.5 → 56 m²; 18 × 1.05 = 18.9 → 19 m
    expect(qty("dpc")).toBe("44");
    expect(qty("dpm")).toBe("56");
    expect(qty("tape")).toBe("19");
    // 30 m² × 2 layers = 60 ÷ 8.5 = 7.06 → 8 rolls
    expect(qty("bituminous_membrane")).toBe("8");
  });

  it("coats the wet floor and walls with the configured coats and coverage", async () => {
    await renderPage();
    metric();
    zeroAll();
    type(/^Wet-area floor area/, "10");
    type(/^Wet-area wall splash area/, "20");
    calculate();
    // (10 + 20) × 2 coats = 60 m² ÷ 4 m²/bag = 15 bags
    expect(qty("cementitious_coating")).toBe("15");
  });

  it("deducts a door added after the wall area was typed", async () => {
    await renderPage();
    metric();
    zeroAll();
    type(/^Wet-area wall splash area/, "20");
    fireEvent.click(screen.getByRole("button", { name: "Add Opening" }));
    type(/^Opening width$/, "2");
    calculate();
    // 2.0 × 1.2 = 2.4 m² opening, 85% deducted = 2.04 m²
    expect(page()).toMatch(/Openings deducted:\s*2\.04 m²/);
    // (20 − 2.04) × 2 coats = 35.92 ÷ 4 = 8.98 → 9 bags (not 40 ÷ 4 = 10)
    expect(qty("cementitious_coating")).toBe("9");
  });

  it("re-reads typed figures when the visitor switches units afterwards", async () => {
    await renderPage();
    zeroAll();
    type(/^DPM membrane area/, "100");
    // Typed as 100 sq ft, then the visitor says it was square metres.
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    calculate();
    expect(qty("dpm")).toBe("100");
  });

  it("reads feet and square feet by default", async () => {
    await renderPage();
    zeroAll();
    type(/^DPC run length/, "100");
    type(/^DPM membrane area/, "538");
    calculate();
    // 100 ft = 30.48 m × 1.10 = 33.53 → 34 m; 538 ft² = 49.98 m² → 50
    expect(qty("dpc")).toBe("34");
    expect(qty("dpm")).toBe("50");
  });

  it("refuses to guess coating bags with no coverage rate", async () => {
    queries.rules = [rule("coats_wet_floor", 2)];
    await renderPage();
    metric();
    zeroAll();
    type(/^Wet-area floor area/, "10");
    calculate();
    expect(page()).toMatch(/This estimate is INCOMPLETE/);
    expect(page()).toMatch(/no coverage rate configured/);
  });
});
