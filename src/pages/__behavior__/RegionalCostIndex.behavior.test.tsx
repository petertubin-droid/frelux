/**
 * Behavioural tests for the regional cost index page.
 *
 * Hand-worked (adjusted = base × factor, fallback order state + category →
 * state general → national baseline):
 *   Lagos labour 1.25:   2,450,000 × 1.25 = 3,062,500
 *   Abuja general 1.10 for materials (no materials row): 80,000 × 1.10 = 88,000
 *   Kano has only a materials row, so general falls to the baseline 0.95:
 *     80,000 × 0.95 = 76,000
 *   US visitor, $10,000 × 1.25 = $12,500 (typed dollars, not converted)
 *   UK-only indices: London general 1.30 × 50,000 = 65,000
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";

const q = vi.hoisted(() => ({
  indices: [] as Record<string, unknown>[],
  baseline: 1,
}));

function index(
  id: string,
  state: string,
  category: string,
  cost_factor: number,
  country?: string,
) {
  return {
    id,
    state,
    category,
    cost_factor,
    country,
    description: null,
    source_reference: `${state} ${category} survey`,
    effective_date: "2026-07-01",
    is_active: true,
    sort_order: 0,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  };
}

const NIGERIA = [
  index("i-1", "Lagos", "labour", 1.25),
  index("i-2", "Abuja", "general", 1.1),
  index("i-3", "Kano", "materials", 1.05),
];

vi.mock("@/lib/estimation/queries", () => ({
  fetchRegionalCostIndices: vi.fn(() =>
    Promise.resolve({ data: q.indices, error: null }),
  ),
  fetchCalcRules: vi.fn(() =>
    Promise.resolve({
      data: [
        {
          id: "r1",
          rule_key: "national_baseline_factor",
          calculator_type: "regional_cost",
          rule_value: { factor: q.baseline },
          rule_status: "verified_frelux",
          is_active: true,
        },
      ],
      error: null,
    }),
  ),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ShareEstimateButton", () => ({
  ShareEstimateButton: () => null,
}));

import RegionalCostIndex from "@/pages/RegionalCostIndex";

beforeEach(() => {
  q.indices = NIGERIA;
  q.baseline = 1;
});
afterEach(() => {
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

async function renderPage(firstState = "Lagos") {
  render(
    <MemoryRouter>
      <RegionalCostIndex />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: firstState });
}

function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function apply() {
  fireEvent.click(screen.getByRole("button", { name: /Apply Regional Factor/i }));
}

describe("regional cost index page, behaviour", () => {
  it("applies the state + category factor to the cost typed", async () => {
    await renderPage();
    set(/Base cost/, "2450000");
    set(/^State/, "Lagos");
    set(/^Category/, "labour");
    apply();
    expect(screen.getByText("₦3,062,500")).toBeInTheDocument();
    expect(
      screen.getByText(/₦2,450,000 × factor 1\.25 \(state \+ category index\)/),
    ).toBeInTheDocument();
  });

  it("falls back to the state general index, then the national baseline, saying so", async () => {
    q.baseline = 0.95;
    await renderPage();
    set(/Base cost/, "80000");
    set(/^State/, "Abuja");
    set(/^Category/, "materials");
    apply();
    expect(screen.getByText("₦88,000")).toBeInTheDocument();
    expect(
      screen.getByText(/No materials index is configured for Abuja/),
    ).toBeInTheDocument();

    set(/^State/, "Kano");
    set(/^Category/, "general");
    apply();
    expect(screen.getByText("₦76,000")).toBeInTheDocument();
    expect(screen.getByText(/national baseline \(0\.95\) was used/)).toBeInTheDocument();
  });

  it("clears the result when the visitor edits the cost, so old figures never sit under new inputs", async () => {
    await renderPage();
    set(/Base cost/, "100000");
    set(/^State/, "Lagos");
    set(/^Category/, "labour");
    apply();
    expect(screen.getByText("₦125,000")).toBeInTheDocument();
    set(/Base cost/, "200000");
    // used to read "₦200,000 × factor 1.25" above a ₦125,000 total
    expect(screen.queryByText("₦125,000")).toBeNull();
    expect(screen.queryByText(/× factor/)).toBeNull();
    apply();
    expect(screen.getByText("₦250,000")).toBeInTheDocument();
    set(/^Category/, "general");
    expect(screen.queryByText("₦250,000")).toBeNull();
  });

  it("prints a US visitor's dollars as typed, not converted as naira", async () => {
    setDisplayCurrencyState("USD", { enabled: true, rates: { USD: 0.00065 } });
    await renderPage();
    expect(screen.getByText(/Base cost \(\$\)/)).toBeInTheDocument();
    set(/Base cost/, "10000");
    set(/^State/, "Lagos");
    set(/^Category/, "labour");
    apply();
    expect(screen.getByText("$12,500")).toBeInTheDocument();
    expect(screen.getByText(/\$10,000 × factor 1\.25/)).toBeInTheDocument();
    expect(screen.queryByText(/₦/)).toBeNull();
  });

  it("follows the configured market when Nigeria has no indices", async () => {
    q.indices = [
      index("g-1", "London", "general", 1.3, "GB"),
      index("g-2", "Manchester", "general", 1.05, "GB"),
    ];
    await renderPage("London");
    expect(screen.getByLabelText(/^Country/)).toHaveValue("GB");
    const table = screen.getByRole("table");
    expect(within(table).getByText("Country")).toBeInTheDocument();
    expect(within(table).getAllByText("GB")).toHaveLength(2);
    set(/Base cost/, "50000");
    set(/^State/, "London");
    apply();
    expect(screen.getByText("₦65,000")).toBeInTheDocument();
    expect(screen.getByText(/× factor 1\.30 \(state \+ category index\)/)).toBeInTheDocument();
  });

  it("refuses a negative cost with no adjusted figure", async () => {
    await renderPage();
    set(/Base cost/, "-5");
    set(/^State/, "Lagos");
    apply();
    expect(
      screen.getByText("Base cost must be zero or a positive number."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/× factor/)).toBeNull();
  });
});
