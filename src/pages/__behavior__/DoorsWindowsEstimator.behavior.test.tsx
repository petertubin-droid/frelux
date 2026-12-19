import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import React from "react";

// Behavioural tests for /doors-windows with the real engine. Fixture rules and
// NG book prices, worked by hand:
//   2 flush × 45,000 = 90,000; 1 panel × 60,000 = 60,000
//   3 doors → 3 frame sets × 15,000 = 45,000; 3 × 3 hinges = 9 × 1,500 = 13,500
//   3 locksets × 8,000 = 24,000; 2 aluminium windows × 70,000 = 140,000
//   material = 372,500. Per-unit labour 5,000 × 5 openings = 25,000 → 397,500.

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
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useQuoteCurrencyCode: () => "NGN",
  useMarket: () => ({
    marketCode: "NG",
    market: {
      code: "NG",
      name: "Nigeria",
      currencyCode: "NGN",
      currencySymbol: "₦",
    },
  }),
}));
vi.mock("@/lib/international/currency-context", () => ({
  useDisplayCurrency: () => ({ symbol: "₦", code: "NGN" }),
}));

let bookPrices: Record<string, number> = {};
const MATERIAL_SLUGS = [
  "door-flush",
  "door-panel",
  "door-security",
  "door-frame",
  "door-hinge",
  "door-lockset",
  "window-aluminium",
  "window-louver",
  "glazing-per-m2",
];
const createEstimate = vi.fn();
vi.mock("@/lib/estimation/queries", () => ({
  fetchCalcRules: vi.fn().mockResolvedValue({
    data: [
      {
        id: "rule-hinges",
        calculator_type: "doors_windows",
        rule_key: "hinges_per_door",
        rule_value: { value: 3 },
        is_active: true,
      },
    ],
    error: null,
  }),
  fetchEstimationMaterials: vi.fn().mockImplementation(() =>
    Promise.resolve({
      data: MATERIAL_SLUGS.map((slug) => ({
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
  createEstimate: (...a: unknown[]) => createEstimate(...a),
  createEstimateItem: vi.fn().mockResolvedValue({ data: {}, error: null }),
}));

import DoorsWindowsEstimator from "@/pages/DoorsWindowsEstimator";

const FULL_BOOK = {
  "door-flush": 45000,
  "door-panel": 60000,
  "door-frame": 15000,
  "door-hinge": 1500,
  "door-lockset": 8000,
  "window-aluminium": 70000,
};

async function openPage() {
  render(
    <MemoryRouter>
      <DoorsWindowsEstimator />
    </MemoryRouter>,
  );
  // Rules and book load asynchronously; let them land before Calculate.
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

function field(label: RegExp) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

function enterSchedule() {
  fireEvent.change(field(/^Flush doors$/), { target: { value: "2" } });
  fireEvent.change(field(/^Panel doors$/), { target: { value: "1" } });
  fireEvent.change(field(/^Aluminium sliding windows$/), {
    target: { value: "2" },
  });
}

function calculate() {
  fireEvent.click(screen.getByRole("button", { name: /Calculate estimate/i }));
}

function card(title: RegExp) {
  const label = screen
    .getAllByText(title)
    .find((el) => el.tagName === "P") as HTMLElement;
  return label.parentElement as HTMLElement;
}

describe("DoorsWindowsEstimator (behaviour)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    bookPrices = { ...FULL_BOOK };
    createEstimate.mockResolvedValue({ data: { id: "est-1" }, error: null });
  });

  it("derives frames, hinges and locksets from the door count and totals the schedule", async () => {
    await openPage();
    enterSchedule();
    calculate();
    await waitFor(() =>
      expect(screen.getByTestId("qty-hinges").textContent).toContain("9"),
    );
    expect(screen.getByTestId("qty-door_frames").textContent).toContain("3");
    expect(screen.getByTestId("qty-locksets").textContent).toContain("3");
    expect(
      within(card(/^Material subtotal$/)).getByText(/372,500/),
    ).toBeTruthy();
    expect(within(card(/^Grand total$/)).getByText(/372,500/)).toBeTruthy();
    expect(within(card(/^Labour$/)).getByText("Not included")).toBeTruthy();
  });

  it("adds per-unit labour across doors and windows, and keeps describing that result when the select changes", async () => {
    await openPage();
    enterSchedule();
    fireEvent.change(screen.getByLabelText(/Labour mode/i), {
      target: { value: "per_door" },
    });
    fireEvent.change(field(/Rate per unit/i), { target: { value: "5000" } });
    calculate();
    await waitFor(() =>
      expect(within(card(/^Grand total$/)).getByText(/397,500/)).toBeTruthy(),
    );
    expect(within(card(/^Labour$/)).getByText(/25,000/)).toBeTruthy();
    // Changing the select without recalculating must not relabel the shown
    // result: the grand total still includes the 25,000.
    fireEvent.change(screen.getByLabelText(/Labour mode/i), {
      target: { value: "none" },
    });
    expect(within(card(/^Labour$/)).getByText(/25,000/)).toBeTruthy();
    expect(within(card(/^Grand total$/)).getByText(/397,500/)).toBeTruthy();
  });

  it("drops the lockset line when locksets are excluded", async () => {
    await openPage();
    enterSchedule();
    fireEvent.click(screen.getByLabelText(/Include locksets/i));
    calculate();
    await waitFor(() =>
      expect(within(card(/^Grand total$/)).getByText(/348,500/)).toBeTruthy(),
    );
    expect(screen.queryByTestId("qty-locksets")).toBeNull();
  });

  it("an unpriced lockset leaves the total unavailable and names the gap", async () => {
    bookPrices = { ...FULL_BOOK };
    delete (bookPrices as Record<string, number>)["door-lockset"];
    await openPage();
    enterSchedule();
    calculate();
    await waitFor(() =>
      expect(screen.getByTestId("estimate-status").textContent).toMatch(
        /INCOMPLETE/,
      ),
    );
    expect(screen.getByTestId("estimate-status").textContent).toMatch(
      /Door locksets/,
    );
    expect(within(card(/^Grand total$/)).getByText("N/A")).toBeTruthy();
    // 372,500 − 24,000 priced so far.
    expect(
      within(card(/^Of which priced so far$/)).getByText(/348,500/),
    ).toBeTruthy();
  });

  it("saves with a readable estimate reference", async () => {
    await openPage();
    enterSchedule();
    calculate();
    const saveButton = await screen.findByRole("button", {
      name: /Save estimate/i,
    });
    fireEvent.click(saveButton);
    await waitFor(() => expect(createEstimate).toHaveBeenCalled());
    const ref = (createEstimate.mock.calls[0][0] as { estimate_ref: string })
      .estimate_ref;
    expect(ref).toMatch(/^DOORWIN-[0-9A-Z]+$/);
    await waitFor(() =>
      expect(screen.getByTestId("save-state").textContent).toContain(
        `Saved (${ref})`,
      ),
    );
  });

  it("Start over clears the schedule, labour and result", async () => {
    await openPage();
    enterSchedule();
    calculate();
    await screen.findByTestId("qty-hinges");
    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(field(/^Flush doors$/).value).toBe("");
    expect(field(/^Aluminium sliding windows$/).value).toBe("");
    expect(
      (screen.getByLabelText(/Labour mode/i) as HTMLSelectElement).value,
    ).toBe("none");
    expect(screen.queryByTestId("qty-hinges")).toBeNull();
  });
});
