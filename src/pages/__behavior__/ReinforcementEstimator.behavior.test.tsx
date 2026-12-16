/**
 * Behavioural tests for the reinforcement estimator page: a visitor types a
 * bar schedule, presses Calculate, and reads the stock lengths, tonnage,
 * prices and refusals the page shows. The engine has its own unit tests;
 * these pin what the page hands the engine and what it shows back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
    "rebar-12mm-per-length",
    "rebar-16mm-per-length",
    "rebar-20mm-per-length",
    "rebar-25mm-per-length",
    "binding-wire-per-kg",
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
  resolveMarketRebar: vi.fn(async () => ({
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

import ReinforcementEstimator from "@/pages/ReinforcementEstimator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";
import { fetchCalcRules, fetchMarketPriceBook } from "@/lib/estimation/queries";

const rule = (rule_key: string, value: number) => ({
  rule_key,
  rule_value: { value },
  is_active: true,
});

async function renderPage() {
  render(
    <MemoryRouter>
      <ReinforcementEstimator />
    </MemoryRouter>,
  );
  // Rules and prices load asynchronously; calculate only once they are in.
  await waitFor(() => expect(fetchMarketPriceBook).toHaveBeenCalled());
  await waitFor(() => expect(fetchCalcRules).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
}

const cutting = (dia: number) =>
  screen.getByLabelText(new RegExp(`^${dia} mm .*total cutting length`, "i"));

const type = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });

const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate estimate/i }));

const qty = (key: string) => screen.getByTestId(`qty-${key}`).textContent;

describe("Reinforcement estimator: what a visitor sees", () => {
  beforeEach(() => {
    localStorage.clear();
    market.code = "NG";
    queries.rules = [];
    queries.prices = new Map();
    publishEntitlement({ isPaid: true, isAdmin: false });
  });
  afterEach(() => resetEntitlement());

  it("reads cutting lengths in feet by default and buys whole 12 m stock lengths", async () => {
    await renderPage();
    // 100 ft = 30.48 m → 30.48 / 12 = 2.54 → 3 lengths.
    type(cutting(12), "100");
    calculate();
    expect(qty("rebar_12mm")).toBe("3");
    // Tonnage comes from the true cutting length: 30.48 × 0.888 ≈ 27.1 kg.
    expect(screen.getByText(/≈ 27\.1 kg/)).toBeInTheDocument();
  });

  it("switches to metres and recalculates from the same typed number", async () => {
    await renderPage();
    fireEvent.click(
      screen.getAllByRole("button", { name: /^met(re|er)s$/i })[0],
    );
    type(cutting(16), "25");
    calculate();
    // 25 m / 12 m = 2.08 → 3 lengths, 25 × 1.578 = 39.5 kg.
    expect(qty("rebar_16mm")).toBe("3");
    expect(screen.getByText(/≈ 39\.5 kg/)).toBeInTheDocument();
  });

  it("applies the configured lap and waste allowance before rounding up", async () => {
    queries.rules = [rule("rebar_lap_waste_pct", 10)];
    await renderPage();
    fireEvent.click(
      screen.getAllByRole("button", { name: /^met(re|er)s$/i })[0],
    );
    // 24 m is exactly two bars, but +10 % makes 26.4 m → 3 bars.
    type(cutting(20), "24");
    calculate();
    expect(qty("rebar_20mm")).toBe("3");
  });

  it("buys US stock lengths (20 ft) when the visitor's market is the US", async () => {
    market.code = "US";
    await renderPage();
    // 200 ft = 60.96 m → 60.96 / 6.1 = 9.99 → 10 bars, not 6 × 12 m.
    type(cutting(12), "200");
    calculate();
    expect(qty("rebar_12mm")).toBe("10");
    expect(screen.queryByText(/12 m planning fallback/)).toBeNull();
  });

  it("refuses a negative length and names the diameter", async () => {
    await renderPage();
    type(cutting(25), "-5");
    calculate();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      /25 mm cutting length must be a positive number/,
    );
    expect(screen.queryByTestId("estimate-status")).toBeNull();
  });

  it("reports an empty schedule as missing instead of inventing steel", async () => {
    await renderPage();
    calculate();
    const status = await screen.findByTestId("estimate-status");
    expect(status).toHaveTextContent(/INCOMPLETE/);
    expect(status).toHaveTextContent(/will not invent steel/);
  });

  it("shows a quantity with PRICE NOT CONFIGURED when the book has no price", async () => {
    await renderPage();
    type(cutting(12), "100");
    calculate();
    const table = screen.getByRole("table", {
      name: /Reinforcement material takeoff/i,
    });
    expect(within(table).getByText("PRICE NOT CONFIGURED")).toBeInTheDocument();
    expect(screen.getByTestId("estimate-status")).toHaveTextContent(
      /PRICE NOT CONFIGURED/,
    );
  });

  it("prices every line and says the estimate is complete once rules and prices exist", async () => {
    queries.rules = [rule("binding_wire_kg_per_tonne", 10)];
    queries.prices = new Map([
      ["rebar-12mm-per-length", 9000],
      ["binding-wire-per-kg", 1500],
    ]);
    await renderPage();
    fireEvent.click(
      screen.getAllByRole("button", { name: /^met(re|er)s$/i })[0],
    );
    // 120 m → 10 bars × 9,000 = 90,000; 106.56 kg → 0.107 t × 10 → 2 kg wire.
    type(cutting(12), "120");
    calculate();
    expect(qty("rebar_12mm")).toBe("10");
    expect(qty("binding_wire")).toBe("2");
    expect(screen.getByTestId("estimate-status")).toHaveTextContent(
      /Complete estimate/,
    );
  });

  it("refuses per-tonne labour without a rate", async () => {
    await renderPage();
    type(cutting(12), "100");
    fireEvent.change(screen.getByLabelText(/Labour mode/i), {
      target: { value: "per_tonne" },
    });
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /per-tonne rate is required/,
    );
  });
});

describe("Reinforcement estimator: a free visitor", () => {
  beforeEach(() => {
    localStorage.clear();
    market.code = "NG";
    queries.rules = [];
    queries.prices = new Map();
  });
  afterEach(() => resetEntitlement());

  it("sees the quantities and the plan panel, with no PDF export or share", async () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    await renderPage();
    type(cutting(12), "100");
    calculate();
    expect(qty("rebar_12mm")).toBe("3");
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeNull();
  });

  it("gets the PDF export on a plan", async () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    await renderPage();
    type(cutting(12), "100");
    calculate();
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeInTheDocument();
  });
});
