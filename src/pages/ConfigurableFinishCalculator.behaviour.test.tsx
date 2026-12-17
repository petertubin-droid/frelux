// Behavioural tests for the database-driven finish calculator: a verified
// coverage-based product must produce the hand-calculated pack count, waste
// and cost, ft² input must convert before the engine divides by m² coverage,
// and a product without verified coverage must refuse to quote.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import type { ConfigurableFinishProduct } from "@/lib/estimation/queries";

const fetchProducts = vi.fn();

vi.mock("@/lib/estimation/queries", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/estimation/queries")>();
  return {
    ...actual,
    fetchConfigurableFinishProducts: (...a: unknown[]) => fetchProducts(...a),
  };
});
vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {};
  for (const m of [
    "select",
    "eq",
    "order",
    "limit",
    "in",
    "insert",
    "maybeSingle",
    "single",
  ])
    chain[m] = () => chain;
  chain.then = (r: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null }).then(r);
  return {
    supabase: {
      from: () => chain,
      auth: {
        getUser: async () => ({ data: { user: null } }),
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe() {} } },
        }),
      },
      functions: { invoke: async () => ({ data: null, error: null }) },
    },
  };
});
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({ market: { marketCode: "NG", country_name: "Nigeria" } }),
  useCurrencySymbol: () => "NGN ",
}));
vi.mock("@/lib/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/i18n")>();
  return {
    ...actual,
    useLanguage: () =>
      ({ t: (key: string) => key }) as unknown as ReturnType<
        typeof actual.useLanguage
      >,
  };
});
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: () => {},
  useBreadcrumbJsonLd: () => {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import ConfigurableFinishCalculator from "./ConfigurableFinishCalculator";

function product(coverage: number | null): ConfigurableFinishProduct {
  return {
    id: "p1",
    name: "Test Stone Render",
    slug: "test-stone-render",
    brand: null,
    product_notes: null,
    technical_spec: null,
    standard_pack_size: 25,
    pack_unit_symbol: "bag",
    price_per_pack: 5000,
    price_currency: "NGN",
    profiles: [
      {
        id: "q1",
        product_id: "p1",
        name: "Standard",
        slug: "standard",
        description: null,
        calculation_model: "coverage_based",
        coverage,
        coverage_min: coverage,
        coverage_max: coverage,
        coverage_unit: "m2_per_package",
        consumption_min: null,
        consumption_max: null,
        consumption_unit: null,
        default_coats: 2,
        waste_percentage: 10,
        is_active: true,
        sort_order: 1,
      },
    ],
  };
}

async function renderAndCalculate(area: string, unit: "m2" | "ft2" = "m2") {
  render(
    <MemoryRouter>
      <BuildingSizeProvider>
        <ConfigurableFinishCalculator
          category="mineral_stone"
          refPrefix="MST"
          title="Mineral Stone Calculator"
          subtitle="Deterministic Mineral Stone estimation."
          calcEvent="mineral_stone_calculated"
          calculatorType="mineral_stone"
          embedded
        />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );
  const areaInput = await screen.findByPlaceholderText("e.g. 53.89");
  await waitFor(() =>
    expect(
      (screen.getByLabelText(/coats \/ layers/i) as HTMLInputElement).value,
    ).toBe("2"),
  );
  fireEvent.change(areaInput, { target: { value: area } });
  fireEvent.change(screen.getByLabelText(/^unit/i), {
    target: { value: unit },
  });
  fireEvent.click(screen.getByRole("button", { name: /^calculate$/i }));
}

describe("ConfigurableFinishCalculator behaviour", () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchProducts.mockReset();
  });

  it("quotes packs, waste and cost from verified coverage", async () => {
    fetchProducts.mockResolvedValue({ data: [product(10)], error: null });
    await renderAndCalculate("50");
    // 50 m² × 2 coats ÷ 10 m²/pack = 10 packs; +10% waste = 11 packs.
    const req = await screen.findByText("Material requirement (with waste)");
    expect(req.parentElement!.textContent).toMatch(/\b11\b/);
    expect(req.parentElement!.textContent).toMatch(/Raw:\s*10\b/);
    const purchase = screen.getByText("Purchase quantity").parentElement!;
    expect(purchase.textContent).toMatch(/\D11 bag/);
    // 11 packs × 5,000 = 55,000.
    const cost = screen.getByText("Total cost").parentElement!;
    expect(cost.textContent!.replace(/[^\d]/g, "")).toContain("55000");
  });

  it("converts ft² to m² before dividing by m² coverage", async () => {
    fetchProducts.mockResolvedValue({ data: [product(10)], error: null });
    // 538 ft² = 49.98 m² → 10.996 packs with waste → buy 11. (Just over
    // 50 m² would round up to 12: packs are always rounded up, never down.)
    await renderAndCalculate("538", "ft2");
    const purchase = (await screen.findByText("Purchase quantity"))
      .parentElement!;
    expect(purchase.textContent).toMatch(/\D11 bag/);
  });

  it("refuses to quote when the product has no verified coverage", async () => {
    fetchProducts.mockResolvedValue({ data: [product(null)], error: null });
    await renderAndCalculate("50");
    expect(await screen.findByText(/coverage is not configured/i)).toBeTruthy();
    expect(screen.queryByText("Purchase quantity")).toBeNull();
  });
});
