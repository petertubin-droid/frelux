import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import React from "react";

// Behavioural tests for /electrical with the real engine. Fixture rules:
// 10 lighting / 8 socket points per circuit, 10% cable waste, conduit 3 m per
// lighting point and 4 m per socket point, 1 junction box per lighting point.
// The opening house (10 lights, 8 sockets, 1 dedicated, 10 switches, 1 board)
// with runs 8 / 10 / 15 / 10 / 20 m, worked by hand:
//   circuits ceil(10/10) + ceil(8/8) + 1 = 3 → 3 breakers × 4,500 = 13,500
//   lighting 10 × 8 = 80 × 1.1 = 88 m × 500 = 44,000
//   socket 8 × 10 = 80 → 88 m × 700 = 61,600
//   dedicated 1 × 15 = 15 × 1.1 = 16.5 → 17 m × 1,200 = 20,400
//   earth (follows sockets) 8 × 10 → 88 m × 300 = 26,400
//   feeder 1 × 20 = 20 → 22 m × 2,000 = 44,000
//   conduit 10 × 3 + 8 × 4 = 62 m × 400 = 24,800; boxes 10 × 250 = 2,500
//   switches 10 × 1,500 = 15,000; sockets 8 × 2,500 = 20,000; board 60,000
//   material = 332,200. Labour 19 points × 2,000 = 38,000 → 370,200.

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
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/components/calculators", () => ({
  SaveToProjectButton: () => null,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/MarketScopeNotice", () => ({ default: () => null }));
vi.mock("@/lib/estimation/quote-export", () => ({ printQuote: vi.fn() }));
vi.mock("@/lib/export-utils", () => ({ downloadCsv: vi.fn() }));

let marketCode = "NG";
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useQuoteCurrencyCode: () => "NGN",
  useMarket: () => ({
    marketCode,
    market: {
      code: marketCode,
      name: marketCode,
      currencyCode: "NGN",
      currencySymbol: "₦",
    },
  }),
}));
vi.mock("@/lib/international/currency-context", () => ({
  useDisplayCurrency: () => ({ symbol: "₦", code: "NGN" }),
}));

const BOOK: Record<string, number> = {
  "elec-cable-lighting": 500,
  "elec-cable-socket": 700,
  "elec-cable-dedicated": 1200,
  "elec-cable-earth": 300,
  "elec-cable-feeder": 2000,
  "elec-conduit": 400,
  "elec-junction-box": 250,
  "elec-breaker": 4500,
  "elec-switch-plate": 1500,
  "elec-socket-outlet": 2500,
  "elec-distribution-board": 60000,
};
let bookPrices: Record<string, number> = { ...BOOK };
const rule = (rule_key: string, value: number) => ({
  id: `rule-${rule_key}`,
  calculator_type: "electrical",
  rule_key,
  rule_value: { value },
  is_active: true,
});
vi.mock("@/lib/estimation/queries", () => ({
  fetchCalcRules: vi.fn().mockImplementation(() =>
    Promise.resolve({
      data: [
        rule("cable_waste_pct", 10),
        rule("conduit_m_per_lighting_point", 3),
        rule("conduit_m_per_socket_point", 4),
        rule("junction_boxes_per_lighting_point", 1),
      ],
      error: null,
    }),
  ),
  fetchEstimationMaterials: vi.fn().mockImplementation(() =>
    Promise.resolve({
      data: Object.keys(BOOK).map((slug) => ({
        id: `mat-${slug}`,
        slug,
        name: slug,
        unit: "unit",
      })),
      error: null,
    }),
  ),
  fetchMarketPriceBook: vi.fn().mockImplementation((market: string) =>
    Promise.resolve({
      market,
      byRef: new Map(
        Object.entries(bookPrices).map(([slug, p]) => [`mat-${slug}`, p]),
      ),
      missingFromMarket: [],
      fromReference: new Set(),
      asOf: new Map(),
      stale: new Set(),
      verified: new Set(),
    }),
  ),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn().mockResolvedValue({ data: {}, error: null }),
}));

import ElectricalEstimator from "@/pages/ElectricalEstimator";

async function renderPage() {
  render(
    <MemoryRouter>
      <ElectricalEstimator />
    </MemoryRouter>,
  );
  // rules, materials and the price book arrive on promises
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const type = (label: RegExp | string, value: string) =>
  fireEvent.change(field(label), { target: { value } });

function typeRuns(unit = "m") {
  type(`Avg lighting cable run per point (${unit})`, "8");
  type(`Avg socket cable run per point (${unit})`, "10");
  type(`Avg dedicated circuit run per point (${unit})`, "15");
  type(`Avg earth cable run per socket point (${unit})`, "10");
  type(`Avg feeder run per distribution board (${unit})`, "20");
}

async function calculate() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /calculate estimate/i }));
  });
}

const qty = (key: string) => screen.getByTestId(`qty-${key}`).textContent;
const summaryValue = (label: string) => {
  const p = screen.getByText(label, { selector: "p" });
  return p.parentElement?.textContent ?? "";
};

describe("ElectricalEstimator: a visitor prices a house wiring job", () => {
  beforeEach(() => {
    localStorage.clear();
    marketCode = "NG";
    bookPrices = { ...BOOK };
  });

  it("sizes cable, conduit, breakers and accessories and totals them with per-point labour", async () => {
    await renderPage();
    typeRuns();
    fireEvent.change(screen.getByLabelText("Labour mode"), {
      target: { value: "per_point" },
    });
    type(/^Rate per point/, "2000");
    await calculate();

    expect(qty("cable_lighting")).toBe("88");
    expect(qty("cable_socket")).toBe("88");
    expect(qty("cable_dedicated")).toBe("17");
    expect(qty("cable_earth")).toBe("88");
    expect(qty("cable_feeder")).toBe("22");
    expect(qty("conduit")).toBe("62");
    expect(qty("junction_boxes")).toBe("10");
    expect(qty("breakers")).toBe("3");
    expect(qty("switch_plates")).toBe("10");
    expect(qty("socket_outlets")).toBe("8");
    expect(qty("distribution_boards")).toBe("1");

    expect(screen.getByTestId("estimate-status").textContent).toMatch(
      /Complete estimate/,
    );
    expect(summaryValue("Material subtotal")).toMatch(/332,200/);
    expect(summaryValue("Labour")).toMatch(/38,000/);
    expect(summaryValue("Grand total")).toMatch(/370,200/);
  });

  it("leaves a cable line unsized and the estimate incomplete when its run is blank", async () => {
    await renderPage();
    typeRuns();
    type("Avg feeder run per distribution board (m)", "");
    await calculate();

    expect(qty("cable_feeder")).toBe("(provide run length)");
    const status = screen.getByTestId("estimate-status").textContent ?? "";
    expect(status).toMatch(/INCOMPLETE/);
    expect(status).toMatch(/Feeder \/ sub-main cable: provide your estimated/);
    expect(summaryValue("Grand total")).not.toMatch(/\d{3},\d{3}/);
    // priced so far = 332,200 − 44,000 feeder
    expect(summaryValue("Of which priced so far")).toMatch(/288,200/);
  });

  it("names an unpriced material instead of inventing a price", async () => {
    bookPrices = { ...BOOK };
    delete bookPrices["elec-breaker"];
    await renderPage();
    typeRuns();
    await calculate();

    expect(qty("breakers")).toBe("3");
    expect(screen.getByTestId("estimate-status").textContent).toMatch(
      /Circuit breakers \(one per circuit\): PRICE NOT CONFIGURED/,
    );
    expect(summaryValue("Of which priced so far")).toMatch(/318,700/);
  });

  it("adds circuits as points grow and drops lines whose count is zero", async () => {
    await renderPage();
    typeRuns();
    type("Lighting points", "25"); // ceil(25/10) = 3 circuits
    type("Socket points", "9"); // ceil(9/8) = 2 circuits
    type("Dedicated appliance points", "0");
    await calculate();

    expect(qty("breakers")).toBe("5");
    expect(qty("cable_lighting")).toBe("220"); // 25 × 8 × 1.1
    expect(screen.queryByTestId("qty-cable_dedicated")).toBeNull();
  });

  it("accepts a labour rate of 0 as free labour rather than asking for a rate", async () => {
    await renderPage();
    typeRuns();
    fireEvent.change(screen.getByLabelText("Labour mode"), {
      target: { value: "per_point" },
    });
    type(/^Rate per point/, "0");
    await calculate();

    expect(screen.queryByText(/a per-point rate is required/i)).toBeNull();
    expect(summaryValue("Grand total")).toMatch(/332,200/);
  });

  it("refuses part-points instead of pricing them", async () => {
    await renderPage();
    typeRuns();
    type("Socket points", "2.5");
    await calculate();

    expect(
      screen.getByText(/Socket points must be a whole number/i),
    ).toBeTruthy();
    expect(screen.queryByTestId("qty-cable_socket")).toBeNull();
  });

  it("Start over returns the point counts to the opening house too", async () => {
    await renderPage();
    typeRuns();
    type("Lighting points", "25");
    type("Switches", "30");
    await calculate();
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));

    expect(field("Lighting points").value).toBe("10");
    expect(field("Switches").value).toBe("10");
    expect(field("Avg lighting cable run per point (m)").value).toBe("");
  });
});

describe("ElectricalEstimator: feet market", () => {
  beforeEach(() => {
    localStorage.clear();
    marketCode = "US";
    bookPrices = { ...BOOK };
  });

  it("reads runs typed in feet as feet", async () => {
    await renderPage();
    typeRuns("ft");
    type("Avg lighting cable run per point (ft)", "25");
    await calculate();
    // 25 ft = 7.62 m × 10 points = 76.2 × 1.1 = 83.82 → 84 m
    expect(qty("cable_lighting")).toBe("84");
    // 10 ft socket runs = 3.048 m × 8 = 24.384 × 1.1 = 26.82 → 27 m
    expect(qty("cable_socket")).toBe("27");
  });
});
