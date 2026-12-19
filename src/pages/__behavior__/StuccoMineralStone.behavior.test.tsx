// Behavioural tests for the Stucco and Mineral Stone pages: each wrapper must
// ask the database for its own product category and carry the visitor from
// area entry to a hand-checked bag count and cost. Stucco is sold by mass,
// so it exercises the kg/m² (mass-per-area) path the shared suite skips.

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

import StuccoCalculator from "../StuccoCalculator";
import MineralStoneCalculator from "../MineralStoneCalculator";

function stucco(cons: number | null): ConfigurableFinishProduct {
  return {
    id: "s1",
    name: "Test Stucco",
    slug: "test-stucco",
    brand: null,
    product_notes: null,
    technical_spec: null,
    standard_pack_size: 25,
    pack_unit_symbol: "bag",
    price_per_pack: 5000,
    price_currency: "NGN",
    profiles: [
      {
        id: "sp1",
        product_id: "s1",
        name: "Two-coat",
        slug: "two-coat",
        description: null,
        calculation_model: "mass_per_area",
        coverage: null,
        coverage_min: null,
        coverage_max: null,
        coverage_unit: null,
        consumption_min: cons,
        consumption_max: cons,
        consumption_unit: "kg_per_m2",
        default_coats: 2,
        waste_percentage: 10,
        is_active: true,
        sort_order: 1,
      },
    ],
  } as unknown as ConfigurableFinishProduct;
}

async function fillAndCalculate(area: string, unit: "m2" | "ft2" = "m2") {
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

const page = (el: React.ReactElement) =>
  render(
    <MemoryRouter>
      <BuildingSizeProvider>{el}</BuildingSizeProvider>
    </MemoryRouter>,
  );

describe("Stucco and Mineral Stone pages behaviour", () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchProducts.mockReset();
  });

  it("Stucco loads stucco products and quotes by mass", async () => {
    fetchProducts.mockResolvedValue({ data: [stucco(1.5)], error: null });
    page(<StuccoCalculator embedded />);
    await fillAndCalculate("40");
    expect(fetchProducts).toHaveBeenCalledWith("stucco");
    // The bag names what it holds once: "25 kg bag(s)", not "25 bag bag(s)".
    expect(screen.queryByText(/bag bag/)).toBeNull();
    // 40 m² × 2 coats × 1.5 kg/m² = 120 kg; +10% = 132 kg;
    // 132 ÷ 25 kg bags = 5.28 → buy 6 bags; 6 × 5,000 = 30,000.
    const purchase = (await screen.findByText("Purchase quantity"))
      .parentElement!;
    expect(purchase.textContent).toMatch(/\D6 25 kg bag\(s\)/);
    const cost = screen.getByText("Total cost").parentElement!;
    expect(cost.textContent!.replace(/[^\d]/g, "")).toContain("30000");
  });

  it("Stucco converts ft² before applying kg/m²", async () => {
    fetchProducts.mockResolvedValue({ data: [stucco(1.5)], error: null });
    page(<StuccoCalculator embedded />);
    // 430 ft² = 39.95 m² → 79.90 × 1.5 × 1.1 = 131.8 kg → 6 bags, not 18.
    await fillAndCalculate("430", "ft2");
    const purchase = (await screen.findByText("Purchase quantity"))
      .parentElement!;
    expect(purchase.textContent).toMatch(/\D6 25 kg bag\(s\)/);
  });

  it("Stucco refuses to quote without verified consumption", async () => {
    fetchProducts.mockResolvedValue({ data: [stucco(null)], error: null });
    page(<StuccoCalculator embedded />);
    await fillAndCalculate("40");
    expect(
      await screen.findByText(/consumption \(kg\/m²\) is not configured/i),
    ).toBeTruthy();
    expect(screen.queryByText("Purchase quantity")).toBeNull();
  });

  it("Mineral Stone loads its own category", async () => {
    fetchProducts.mockResolvedValue({ data: [], error: null });
    page(<MineralStoneCalculator embedded />);
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenCalledWith("mineral_stone"),
    );
    expect(fetchProducts).not.toHaveBeenCalledWith("stucco");
  });
});
