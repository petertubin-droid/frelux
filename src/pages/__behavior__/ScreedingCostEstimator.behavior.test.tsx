import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getCreditTransactions: vi.fn().mockResolvedValue([]),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
  logAnalyticsEvent: vi.fn(),
}));
vi.mock("@/lib/estimation/screed-prices", () => ({
  // Price precedence is covered in screed-prices.test.ts; the page tests only
  // need the configured prices to pass through.
  resolveScreedPrices: vi.fn(async (cfg: unknown) => cfg),
}));

vi.mock("@/lib/queries", () => ({
  logAnalyticsEvent: vi.fn(),
  fetchScreedingSystemConfig: vi.fn(),
}));

vi.mock("@/lib/supabase", () => {
  const chainable: Record<string, unknown> = { data: null, error: null };
  const methods = [
    "select",
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "like",
    "ilike",
    "in",
    "is",
    "not",
    "or",
    "and",
    "order",
    "range",
    "limit",
    "single",
    "maybeSingle",
    "insert",
    "update",
    "delete",
    "upsert",
    "count",
    "head",
  ];
  for (const m of methods) chainable[m] = vi.fn(() => chainable);
  const supabase = {
    from: vi.fn(() => chainable),
    channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })) })),
    removeChannel: vi.fn(),
    auth: {
      getSession: vi
        .fn()
        .mockResolvedValue({ data: { session: null }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
  };
  return { supabase };
});

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
beforeEach(() => {
  vi.clearAllMocks();
});

// Test data, simulates what the DB would return
const mockPuttyDbConfig = {
  id: "putty-1",
  system_type: "putty" as const,
  display_name: "Putty",
  description: "Professional Putty screeding calculation.",
  coverage_area_m2: 12,
  coverage_unit: "m²",
  default_coats: 2,
  waste_percentage: 0,
  currency: "NGN",
  currency_symbol: "₦",
  putty_name: "Putty",
  putty_quantity: 2,
  putty_unit: "bucket",
  putty_price_per_unit: 12000,
  paint_name: null,
  paint_quantity: null,
  paint_unit: null,
  paint_price_per_unit: null,
  cement_name: null,
  cement_quantity: null,
  cement_unit: null,
  cement_price_per_unit: null,
  rounding_rule: "ceil" as const,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const mockMixDbConfig = {
  id: "mix-1",
  system_type: "white_cement_paint" as const,
  display_name: "White Cement + Screeding Paint",
  description: "Combined White Cement and Screeding Paint calculation.",
  coverage_area_m2: 20,
  coverage_unit: "m²",
  default_coats: 2,
  waste_percentage: 20,
  currency: "NGN",
  currency_symbol: "₦",
  putty_name: null,
  putty_quantity: null,
  putty_unit: null,
  putty_price_per_unit: null,
  paint_name: "Screeding Paint",
  paint_quantity: 2,
  paint_unit: "bucket",
  paint_price_per_unit: 25000,
  cement_name: "White Cement",
  cement_quantity: 1,
  cement_unit: "bag",
  cement_price_per_unit: 7500,
  rounding_rule: "ceil" as const,
  is_active: true,
  sort_order: 1,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

async function renderEstimator() {
  const { fetchScreedingSystemConfig } = await import("@/lib/queries");
  vi.mocked(fetchScreedingSystemConfig).mockImplementation(
    async (system: string) => ({
      data: system === "putty" ? mockPuttyDbConfig : mockMixDbConfig,
      error: null,
      fellBackToNg: false,
    }),
  );
  const Comp = (await import("@/pages/ScreedingCostEstimator")).default;
  const view = render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
  // The coats control appears once the configured systems have loaded.
  await screen.findByRole(
    "button",
    { name: /Increase coats/i },
    { timeout: 5000 },
  );
  return view;
}

const areaInput = (container: HTMLElement) =>
  container.querySelector('input[type="number"]') as HTMLInputElement;

/** Every value printed beside a result row with this label, in page order. */
const rowValues = (label: string) =>
  screen
    .queryAllByText(label)
    .map((el) => el.nextElementSibling?.textContent ?? "");

/**
 * Behavioural tests: a visitor prices a skim coat with the configured systems.
 * Putty covers 12 m² per 2 buckets at 12,000 a bucket with no waste, over the
 * default 2 coats. White cement + paint covers 20 m² per 2 buckets of paint
 * (25,000) and 1 bag of cement (7,500), plus 20% waste. All figures are
 * worked by hand and rounded up to whole units, as the page buys them.
 */
describe("ScreedingCostEstimator, visitor behaviour", () => {
  it("prices an area typed in the default square feet", async () => {
    const { container } = await renderEstimator();
    // 107.64 ft² is 10 m²: 10 / 12 × 2 = 1.67 buckets, bought as 2.
    fireEvent.change(areaInput(container), { target: { value: "107.64" } });
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["2 buckets"]),
    );
    expect(rowValues("Total cost")[0]).toMatch(/24,000/);
  });

  it("scales quantities with the coats and returns to the default", async () => {
    const { container } = await renderEstimator();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    fireEvent.change(areaInput(container), { target: { value: "12" } });
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["2 buckets"]),
    );

    // A third coat is half as much again: 3 buckets, 36,000.
    fireEvent.click(screen.getByRole("button", { name: /Increase coats/i }));
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["3 buckets"]),
    );
    expect(rowValues("Total cost")[0]).toMatch(/36,000/);

    fireEvent.click(screen.getByText(/Reset to default/i));
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["2 buckets"]),
    );
  });

  it("keeps the area when the visitor switches material system", async () => {
    const { container } = await renderEstimator();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    fireEvent.change(areaInput(container), { target: { value: "20" } });
    await waitFor(() => expect(rowValues("Purchase quantity")).toHaveLength(1));

    fireEvent.click(
      screen.getByText("White Cement + Screeding Paint").closest("button")!,
    );
    // Paint: 2 × 1.2 = 2.4 → 3 buckets (75,000).
    // Cement: 1 × 1.2 = 1.2 → 2 bags (15,000).
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["3 buckets", "2 bags"]),
    );
    const totals = rowValues("Total cost");
    expect(totals[0]).toMatch(/75,000/);
    expect(totals[1]).toMatch(/15,000/);
    expect(areaInput(container).value).toBe("20");
  });

  it("prices a fresh area straight after Start over", async () => {
    const { container } = await renderEstimator();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    fireEvent.change(areaInput(container), { target: { value: "12" } });
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["2 buckets"]),
    );

    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    await waitFor(() => expect(rowValues("Purchase quantity")).toHaveLength(0));
    expect(areaInput(container).value).toBe("");

    // A new measurement must price again without re-picking a system:
    // 24 m² of putty is 4 buckets, 48,000.
    fireEvent.change(areaInput(container), { target: { value: "24" } });
    await waitFor(() =>
      expect(rowValues("Purchase quantity")).toEqual(["4 buckets"]),
    );
    expect(rowValues("Total cost")[0]).toMatch(/48,000/);
  });
});
