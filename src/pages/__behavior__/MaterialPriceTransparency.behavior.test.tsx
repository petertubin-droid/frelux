/**
 * Behavioral, accessibility, and global-readiness tests for public price
 * database transparency ("Last updated" + Nigerian state/city/region picker).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const marketState = vi.hoisted(() => ({
  code: "NG",
  countryName: "Nigeria",
  currencyCode: "NGN",
}));

const queries = vi.hoisted(() => ({
  fetchListings: vi.fn(),
  fetchCities: vi.fn(),
  fetchMaterialHistory: vi.fn(),
}));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    marketCode: marketState.code,
    market: {
      countryName: marketState.countryName,
      currencyCode: marketState.currencyCode,
    },
  }),
  useSeoOfferCurrency: () => marketState.currencyCode,
}));

vi.mock("@/lib/price-index/queries", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/price-index/queries")
  >("@/lib/price-index/queries");
  return {
    ...actual,
    fetchListings: queries.fetchListings,
    fetchCities: queries.fetchCities,
    fetchMaterialHistory: queries.fetchMaterialHistory,
  };
});

vi.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import MaterialPriceIndex from "../MaterialPriceIndex";
import { NIGERIA_REGION_STORAGE_KEY } from "@/lib/price-index/nigeria-regions";

let seq = 0;
const listing = (over: Record<string, unknown> = {}) => {
  seq += 1;
  return {
    price_id: `p-${seq}`,
    material_id: "m-cement",
    name: "Dangote 3X cement, 50 kg bag",
    slug: "ng-cement-dangote-3x-50kg",
    category: "cement",
    sale_unit: "50 kg bag",
    price: 50000,
    currency: "NGN",
    price_kind: "retail",
    market: "NG",
    city_slug: "lagos",
    supplier_name: `Depot ${seq}`,
    source_url: null,
    price_source: "supplier price list",
    effective_date: "2026-10-28",
    verified_at: null,
    verification_status: "verified",
    supporting_submissions: 1,
    ...over,
  };
};

const cityObj = (slug: string, name: string, state: string) => ({
  slug,
  country_code: "NG",
  name,
  state,
  is_active: true,
  sort_order: 0,
});

function renderIndex() {
  return render(
    <MemoryRouter>
      <MaterialPriceIndex />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  marketState.code = "NG";
  marketState.countryName = "Nigeria";
  marketState.currencyCode = "NGN";
  queries.fetchCities.mockResolvedValue({
    cities: [
      cityObj("lagos", "Lagos", "Lagos"),
      cityObj("abuja", "Abuja", "FCT"),
      cityObj("enugu", "Enugu", "Enugu"),
      cityObj("onitsha", "Onitsha", "Anambra"),
      cityObj("owerri", "Owerri", "Imo"),
    ],
    error: null,
  });
  queries.fetchMaterialHistory.mockResolvedValue({ points: [], error: null });
});

describe("MaterialPriceIndex transparency & Nigerian regional picker", () => {
  it("shows the real public Last updated date and catalog scan date", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ effective_date: "2026-09-10" }),
        listing({ effective_date: "2026-11-18" }),
        listing({ effective_date: "2026-10-05" }),
      ],
      error: null,
    });
    renderIndex();

    const bar = await screen.findByRole("region", {
      name: "Price database freshness",
    });
    expect(within(bar).getByText(/Last updated:/i)).toBeInTheDocument();
    expect(within(bar).getByText("18 Nov 2026")).toBeInTheDocument();
    expect(within(bar).getByText(/Catalog scan:/i)).toBeInTheDocument();
    expect(within(bar).getByText(/verified local/i)).toBeInTheDocument();
  });

  it("aggregates South-East cities when South-East region is selected and scopes Lagos directly", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ city_slug: "lagos", price: 62000 }),
        listing({ city_slug: "lagos", price: 63000 }),
        listing({ city_slug: "lagos", price: 64000 }),
        listing({ city_slug: "enugu", price: 50000 }),
        listing({ city_slug: "onitsha", price: 52000 }),
        listing({ city_slug: "owerri", price: 54000 }),
      ],
      error: null,
    });
    renderIndex();
    await screen.findAllByText(/Dangote 3X cement/);

    const regionSelect = screen.getByLabelText("Region (Nigeria)");
    fireEvent.change(regionSelect, { target: { value: "south-east" } });
    expect(localStorage.getItem(NIGERIA_REGION_STORAGE_KEY)).toBe("south-east");

    const seRow = screen.getByRole("button", { name: /Dangote 3X cement/ });
    expect(within(seRow).getByText("South-East")).toBeInTheDocument();
    expect(within(seRow).getByText(/52,000/)).toBeInTheDocument();

    fireEvent.change(regionSelect, { target: { value: "lagos" } });
    const lagosRow = screen.getByRole("button", { name: /Dangote 3X cement/ });
    expect(within(lagosRow).getByText("Lagos")).toBeInTheDocument();
    expect(within(lagosRow).getByText(/63,000/)).toBeInTheDocument();
  });

  it("explains honestly when a chosen Nigerian region falls back to national median", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ city_slug: "lagos", price: 60000 }),
        listing({ city_slug: "lagos", price: 61000 }),
        listing({ city_slug: "lagos", price: 62000 }),
      ],
      error: null,
    });
    renderIndex();
    await screen.findAllByText(/Dangote 3X cement/);

    fireEvent.change(screen.getByLabelText("Region (Nigeria)"), {
      target: { value: "north-west" },
    });
    expect(screen.getByTestId("ng-region-fallback-note")).toHaveTextContent(
      /No city inside North-West/i,
    );
    expect(screen.getAllByText("National median").length).toBeGreaterThan(0);
  });

  it("never shows Nigerian region options when the user is viewing a non-NG market", async () => {
    marketState.code = "GB";
    marketState.countryName = "United Kingdom";
    marketState.currencyCode = "GBP";
    queries.fetchCities.mockResolvedValue({ cities: [], error: null });
    queries.fetchListings.mockResolvedValue({ listings: [], error: null });

    renderIndex();
    await screen.findByRole("region", { name: "Price database freshness" });

    expect(screen.queryByLabelText("Region (Nigeria)")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ng-region-select")).not.toBeInTheDocument();
    expect(screen.getByText(/No verified observation yet/i)).toBeInTheDocument();
  });
});
