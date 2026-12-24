import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listIndexSeries: vi.fn(),
  listMaterialSamples: vi.fn(),
  listMarketProfiles: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/market-intelligence/PriceChart", () => ({
  default: ({ label }: { label: string }) => <div data-testid="price-chart">{label}</div>,
}));
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import MaterialsMarket from "./MaterialsMarket";

describe("MaterialsMarket behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listIndexSeries.mockResolvedValue({
      ok: true,
      data: [
        {
          market: "NG",
          country_name: "Nigeria",
          index_code: "CEM",
          index_name: "Cement Index",
          category: "cement_concrete",
          period_start: "2025-01-01",
          period_label: "Jan 2025",
          index_value: 100,
          base_period: "2020=100",
          publisher: "NBS",
          source_url: null,
          licence_name: null,
          attribution_text: null,
        },
        {
          market: "NG",
          country_name: "Nigeria",
          index_code: "CEM",
          index_name: "Cement Index",
          category: "cement_concrete",
          period_start: "2025-02-01",
          period_label: "Feb 2025",
          index_value: 110,
          base_period: "2020=100",
          publisher: "NBS",
          source_url: null,
          licence_name: null,
          attribution_text: null,
        },
      ],
    });
    mocks.listMaterialSamples.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "s1",
          market: "NG",
          material_slug: "cement-50kg",
          retailer: "Shop A",
          product_name: "Portland Cement 50kg",
          price: 9500,
          currency: "NGN",
          unit: "bag",
          status: "approved",
          source_url: null,
          observed_at: "2025-02-01T00:00:00Z",
        },
        {
          id: "s2",
          market: "GB",
          material_slug: "timber-2x4",
          retailer: "Shop B",
          product_name: "Softwood Timber 2x4",
          price: 12.5,
          currency: "GBP",
          unit: "length",
          status: "approved",
          source_url: null,
          observed_at: "2025-02-01T00:00:00Z",
        },
      ],
    });
    mocks.listMarketProfiles.mockResolvedValue([
      { country_code: "NG", country_name: "Nigeria", region: "Africa", currency_code: "NGN" },
      { country_code: "GB", country_name: "United Kingdom", region: "Europe", currency_code: "GBP" },
    ]);
  });

  it("filters both official series and retailer samples by market and category", async () => {
    render(
      <MemoryRouter>
        <MaterialsMarket />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Portland Cement 50kg")).toBeInTheDocument();
      expect(screen.getByText("Softwood Timber 2x4")).toBeInTheDocument();
    });

    // Category filter now properly filters retailer samples too (regression test).
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "timber" } });
    expect(screen.queryByText("Portland Cement 50kg")).not.toBeInTheDocument();
    expect(screen.getByText("Softwood Timber 2x4")).toBeInTheDocument();
    expect(screen.getByText("No official series match this filter")).toBeInTheDocument();

    // Switching market to NG hides GB timber sample.
    fireEvent.change(screen.getByLabelText("Market"), { target: { value: "NG" } });
    expect(screen.queryByText("Softwood Timber 2x4")).not.toBeInTheDocument();
    expect(screen.getByText("No observations for this market")).toBeInTheDocument();
  });

  it("renders honest error notices when data loading rejects", async () => {
    mocks.listIndexSeries.mockRejectedValueOnce(new Error("Service unavailable"));
    render(
      <MemoryRouter>
        <MaterialsMarket />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Official price indices are unavailable")).toBeInTheDocument();
      expect(screen.getByText("Observed retailer prices are unavailable")).toBeInTheDocument();
    });
  });
});
