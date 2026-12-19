/**
 * Behavioural tests for the flooring estimator: a visitor types a measured
 * floor and skirting run, presses Calculate, and reads the shopping list.
 *
 * Rules and prices below are test fixtures (not market data), worked by hand:
 *   waste 10%, laminate 2.2 m²/pack, underlay 15 m²/roll, adhesive 5 m²/bag,
 *   skirting waste 5%.
 *   Laminate pack ₦9,000, vinyl ₦7,000/m², underlay roll ₦5,000,
 *   adhesive bag ₦6,000, skirting ₦1,200/m. Parquet has no price.
 *
 *   20 m² laminate, 15 m skirting, underlay on:
 *     20 × 1.10 = 22 m² ÷ 2.2 = 10 packs × 9,000 = 90,000
 *     22 ÷ 15 = 1.47 → 2 rolls × 5,000 = 10,000
 *     15 × 1.05 = 15.75 → 16 m × 1,200 = 19,200
 *     material 119,200; per-m² labour 1,500 × 20 = 30,000 → 149,200.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useFaqJsonLd: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/seo/SeoSections", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/components/seo/SeoSections")>();
  return { ...actual, RelatedTools: () => null };
});
vi.mock("@/components/estimation/RecommendedProducts", () => ({
  default: () => null,
}));
vi.mock("@/components/prices/PriceFreshnessNotice", () => ({
  default: () => null,
}));

const marketState = vi.hoisted(() => ({
  area: "sqm" as "sqm" | "sqft",
  length: "meters" as "meters" | "feet",
}));
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useQuoteCurrencyCode: () => "NGN",
  useMarket: () => ({
    marketCode: "NG",
    market: {
      marketCode: "NG",
      currencyCode: "NGN",
      currencySymbol: "₦",
      countryName: "Nigeria",
    },
    preferredLengthUnit: marketState.length,
    preferredAreaUnit: marketState.area,
    setAreaUnit: (unit: "sqm" | "sqft") => {
      marketState.area = unit;
      return Promise.resolve();
    },
    setLengthUnit: (unit: "meters" | "feet") => {
      marketState.length = unit;
      return Promise.resolve();
    },
  }),
}));
vi.mock("@/lib/international/currency-context", () => ({
  useDisplayCurrency: () => ({
    currencyCode: "NGN",
    currencySymbol: "₦",
    symbol: "₦",
    format: (value: number) => value.toFixed(0),
  }),
}));

const rule = (rule_key: string, value: number) => ({
  rule_key,
  rule_value: { value },
  is_active: true,
  market: null,
});
const PRICES: Record<string, number> = {
  "flooring-laminate-pack": 9000,
  "flooring-vinyl-m2": 7000,
  "flooring-underlay-roll": 5000,
  "flooring-adhesive-bag": 6000,
  "flooring-skirting-m": 1200,
};
const SLUGS = [...Object.keys(PRICES), "flooring-parquet-m2"];

vi.mock("@/lib/estimation/queries", () => ({
  fetchCalcRules: vi.fn(async () => ({
    data: [
      rule("floor_waste_pct", 10),
      rule("laminate_pack_coverage_m2", 2.2),
      rule("underlay_roll_coverage_m2", 15),
      rule("adhesive_coverage_m2_per_bag", 5),
      rule("skirting_waste_pct", 5),
    ],
    error: null,
  })),
  fetchEstimationMaterials: vi.fn(async () => ({
    data: SLUGS.map((slug) => ({ id: `id-${slug}`, slug })),
    error: null,
  })),
  fetchMarketPriceBook: vi.fn(async () => ({
    byRef: new Map(
      Object.entries(PRICES).map(([slug, price]) => [`id-${slug}`, price]),
    ),
    asOf: new Map(),
    stale: new Map(),
    verified: new Map(),
  })),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn(),
}));

import FlooringEstimator from "@/pages/FlooringEstimator";
import { fetchMarketPriceBook } from "@/lib/estimation/queries";

async function renderPage() {
  render(
    <MemoryRouter>
      <FlooringEstimator />
    </MemoryRouter>,
  );
  // Rules and prices arrive on a promise; let them land before calculating.
  await vi.waitFor(() =>
    expect(vi.mocked(fetchMarketPriceBook)).toHaveBeenCalled(),
  );
  await new Promise((r) => setTimeout(r, 0));
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /calculate materials/i }));
const amount = (s: string) => Number(s.replace(/[^\d.]/g, ""));

/** Quantity and line total of the shopping-list row whose material matches. */
function row(material: RegExp) {
  const table = screen.getByRole("table", {
    name: /material quantities and prices/i,
  });
  const tr = within(table)
    .getAllByRole("row")
    .map((r) => r as HTMLTableRowElement)
    .find((r) => material.test(r.cells[0]?.textContent ?? ""));
  if (!tr) throw new Error(`no row for ${material}`);
  return {
    quantity: (tr.cells[1].textContent ?? "").replace(/\s+/g, " ").trim(),
    total: tr.cells[3].textContent ?? "",
  };
}
/** The figure beside a totals label. */
function total(label: RegExp): string {
  const el = screen.getAllByText(label).find((n) => n.tagName === "SPAN");
  return el?.parentElement?.lastElementChild?.textContent ?? "";
}

beforeEach(() => {
  marketState.area = "sqm";
  marketState.length = "meters";
  window.localStorage.clear();
});

describe("FlooringEstimator behaviour", () => {
  it("buys whole laminate packs, underlay rolls and skirting metres from the measured floor", async () => {
    await renderPage();
    type(/floor area/i, "20");
    type(/skirting run/i, "15");
    calculate();

    expect(row(/laminate flooring/i).quantity).toBe("10 packs");
    expect(amount(row(/laminate flooring/i).total)).toBe(90000);
    expect(row(/underlay/i).quantity).toBe("2 rolls");
    expect(amount(row(/underlay/i).total)).toBe(10000);
    expect(row(/skirting board/i).quantity).toBe("16 m");
    expect(amount(row(/skirting board/i).total)).toBe(19200);
    expect(amount(total(/^material subtotal$/i))).toBe(119200);
    expect(amount(total(/^estimated material cost$/i))).toBe(119200);
  });

  it("adds per-m² labour separately and relabels the total", async () => {
    await renderPage();
    type(/floor area/i, "20");
    type(/skirting run/i, "15");
    fireEvent.change(screen.getByLabelText(/labour mode/i), {
      target: { value: "per_m2" },
    });
    type(/rate per m²/i, "1500");
    calculate();

    expect(amount(total(/^labour$/i))).toBe(30000);
    expect(amount(total(/^material subtotal$/i))).toBe(119200);
    expect(amount(total(/^estimated total$/i))).toBe(149200);
  });

  it("prices vinyl by the whole m² and sizes glue-down adhesive on the laid area", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/^flooring type$/i), {
      target: { value: "vinyl" },
    });
    fireEvent.click(screen.getByLabelText(/include underlay/i));
    fireEvent.click(screen.getByLabelText(/include adhesive/i));
    type(/floor area/i, "20");
    type(/skirting run/i, "0");
    calculate();

    // 22 m² × 7,000 = 154,000; 22 ÷ 5 = 4.4 → 5 bags × 6,000 = 30,000.
    expect(row(/vinyl/i).quantity).toBe("22 m²");
    expect(amount(row(/vinyl/i).total)).toBe(154000);
    expect(row(/adhesive/i).quantity).toBe("5 bags");
    expect(screen.queryByText(/flooring underlay/i)).toBeNull();
    expect(screen.queryByText(/^skirting board$/i)).toBeNull();
    expect(amount(total(/^estimated material cost$/i))).toBe(184000);
  });

  it("reads a feet market's figures in ft² and ft, and its labour rate per ft²", async () => {
    marketState.area = "sqft";
    marketState.length = "feet";
    await renderPage();
    // 200 ft² = 18.58 m² × 1.10 = 20.44 m² ÷ 2.2 = 9.29 → 10 packs;
    // 49.21 ft = 15.00 m × 1.05 = 15.75 → 16 m.
    type(/floor area \(ft²\)/i, "200");
    type(/room perimeter \(ft\)/i, "49.21");
    fireEvent.change(screen.getByLabelText(/labour mode/i), {
      target: { value: "per_m2" },
    });
    // ₦150 per ft² over 200 ft² is ₦30,000, whatever unit the engine works in.
    type(/rate per ft²/i, "150");
    calculate();

    expect(row(/laminate flooring/i).quantity).toBe("10 packs");
    expect(row(/skirting board/i).quantity).toBe("16 m");
    expect(Math.abs(amount(total(/^labour$/i)) - 30000)).toBeLessThan(0.01);
  });

  it("leaves a blank skirting run unsized and the total unpriced", async () => {
    await renderPage();
    type(/floor area/i, "20");
    calculate();

    expect(row(/skirting board/i).quantity).toMatch(/^missing/);
    expect(total(/^material subtotal$/i)).toBe("Some items unpriced");
    expect(total(/^estimated material cost$/i)).toBe("Not priced");
    // What is sized is still priced so far: 90,000 + 10,000.
    expect(amount(total(/^priced so far$/i))).toBe(100000);
  });

  it("Start over forgets a supplier price typed for the last job", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/^flooring type$/i), {
      target: { value: "parquet" },
    });
    fireEvent.click(screen.getByLabelText(/include underlay/i));
    type(/floor area/i, "20");
    type(/skirting run/i, "0");
    calculate();
    // Parquet has no book price, so the buyer is asked for one.
    fireEvent.change(screen.getByLabelText(/your price per m²/i), {
      target: { value: "10000" },
    });
    calculate();
    expect(amount(row(/parquet/i).total)).toBe(220000);

    fireEvent.click(screen.getByRole("button", { name: /start over/i }));
    fireEvent.change(screen.getByLabelText(/^flooring type$/i), {
      target: { value: "parquet" },
    });
    fireEvent.click(screen.getByLabelText(/include underlay/i));
    type(/floor area/i, "20");
    type(/skirting run/i, "0");
    calculate();

    expect(row(/parquet/i).total).toMatch(/not priced/i);
    expect(
      (screen.getByLabelText(/your price per m²/i) as HTMLInputElement).value,
    ).toBe("");
  });
});
