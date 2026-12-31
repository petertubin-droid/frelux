/**
 * Behavioural tests for the foundation estimator: a visitor types the measured
 * concrete volume, blockwork area, hardcore and formwork, presses Calculate
 * estimate and reads the bill. Figures are worked by hand:
 *   dry = wet × (1 + waste) × 1.54; cement m³ = dry × c / (c + s + g);
 *   bags = cement m³ ÷ (bag kg ÷ 1440 kg/m³), rounded up;
 *   blocks = area ÷ ((L + 12 mm joint) × (H + 12 mm joint)), rounded up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    "cement-per-bag",
    "sand-per-m3",
    "granite-per-m3",
    "hardcore-per-m3",
    "block-per-piece",
    "formwork-per-m2",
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

vi.mock("@/lib/estimation/structural-market", () => ({
  resolveStructuralMarketPricing: vi.fn(async () => ({
    overrides: {},
    unresolved: [],
    provenance: [],
  })),
}));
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

import FoundationEstimator from "@/pages/FoundationEstimator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";
import { fetchCalcRules, fetchMarketPriceBook } from "@/lib/estimation/queries";

const mix124 = {
  rule_key: "concrete_mix_ratio",
  rule_value: { value: { cement: 1, sand: 2, granite: 4 } },
  is_active: true,
};

async function renderPage() {
  render(
    <MemoryRouter>
      <FoundationEstimator />
    </MemoryRouter>,
  );
  await waitFor(() => expect(fetchMarketPriceBook).toHaveBeenCalled());
  await waitFor(() => expect(fetchCalcRules).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
}

const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const metric = () => {
  fireEvent.click(screen.getByRole("button", { name: "Cubic metres" }));
  fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
};
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate estimate/i }));
const qty = (key: string) => screen.getByTestId(`qty-${key}`).textContent;
const page = () => document.body.textContent ?? "";

function fillAll(concrete: string, blocks = "0", hardcore = "0", form = "0") {
  type(/^Foundation concrete volume/, concrete);
  type(/^Blockwork-to-DPC wall area/, blocks);
  type(/^Hardcore fill volume/, hardcore);
  type(/^Formwork contact area/, form);
}

describe("Foundation estimator: what a visitor sees", () => {
  beforeEach(() => {
    localStorage.clear();
    market.code = "NG";
    queries.rules = [mix124];
    queries.prices = new Map();
    publishEntitlement({ isPaid: true, isAdmin: false });
  });
  afterEach(() => resetEntitlement());

  it("mixes 10 m³ of 1:2:4 concrete into 50 kg bags, sand and granite", async () => {
    await renderPage();
    metric();
    fillAll("10", "0", "2.3", "12.5");
    calculate();
    // dry 10 × 1.54 = 15.4 m³; cement 15.4 / 7 = 2.2 m³ ÷ (50/1440) = 63.36 → 64
    expect(qty("cement")).toBe("64");
    expect(page()).toMatch(/Cement \(50 kg bags\)/);
    // sand 4.4 → 5 m³, granite 8.8 → 9 m³, hardcore 2.3 → 3, formwork 12.5 → 13
    expect(qty("sand")).toBe("5");
    expect(qty("granite")).toBe("9");
    expect(qty("hardcore")).toBe("3");
    expect(qty("formwork")).toBe("13");
  });

  it("counts Nigerian sandcrete blocks without a configured blocks rule", async () => {
    await renderPage();
    metric();
    fillAll("0", "10");
    calculate();
    // 450×225 mm + 12 mm joints: 1 / (0.462 × 0.237) = 9.133/m² × 10 = 91.3 → 92
    expect(qty("blocks")).toBe("92");
    expect(page()).not.toMatch(/no blocks-per-m² rule configured/);
  });

  it("sizes cement in the UK's 25 kg bags and its 440×215 mm blocks", async () => {
    market.code = "GB";
    await renderPage();
    metric();
    fillAll("10", "10");
    calculate();
    // 2.2 m³ ÷ (25/1440) = 126.72 → 127 bags of 25 kg
    expect(qty("cement")).toBe("127");
    expect(page()).toMatch(/Cement \(25 kg bags\)/);
    // 1 / (0.452 × 0.227) = 9.746/m² × 10 = 97.46 → 98
    expect(qty("blocks")).toBe("98");
  });

  it("reads cubic feet by default", async () => {
    await renderPage();
    // 353.147 ft³ = 10.0 m³ → the same 64 bags
    fillAll("353.147");
    calculate();
    expect(qty("cement")).toBe("64");
  });

  it("prices lines and adds per-m³ labour on the concrete volume", async () => {
    queries.prices = new Map([
      ["cement-per-bag", 10000],
      ["sand-per-m3", 20000],
      ["granite-per-m3", 30000],
    ]);
    await renderPage();
    metric();
    fillAll("10");
    fireEvent.change(field(/^Labour mode/), { target: { value: "per_m3" } });
    type(/^Rate per m³/, "5000");
    calculate();
    // 64 × 10,000 = 640,000; 5 × 20,000 = 100,000; 9 × 30,000 = 270,000
    expect(page()).toMatch(/640,000/);
    expect(page()).toMatch(/270,000/);
    // labour 10 m³ × 5,000 = 50,000
    expect(page()).toMatch(/50,000/);
  });

  it("refuses to guess a mix when no ratio is configured", async () => {
    queries.rules = [];
    await renderPage();
    metric();
    fillAll("10");
    calculate();
    expect(page()).toMatch(/This estimate is INCOMPLETE/);
    expect(page()).toMatch(/no mix ratio configured/);
    expect(screen.queryByTestId("qty-cement")).toBeNull();
  });

  it("marks blank measurements incomplete instead of assuming them", async () => {
    await renderPage();
    calculate();
    expect(page()).toMatch(/enter the foundation concrete volume/);
    expect(page()).toMatch(/enter the wall area to DPC/);
  });
});

describe("Foundation estimator: Track My Build link", () => {
  it("tells the visitor the foundation is the first big payment and where to track it", async () => {
    await renderPage();
    const box = await screen.findByTestId("track-my-build-link");
    const link = within(box).getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(box.textContent).toMatch(/foundation is the first big payment on site/);
  });
});
