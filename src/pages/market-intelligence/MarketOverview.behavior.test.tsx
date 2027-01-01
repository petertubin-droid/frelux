import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listCompanies: vi.fn(),
  listIndexSeries: vi.fn(),
  listMarketProfiles: vi.fn(),
  fetchProviderStatus: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/market-intelligence/PriceChart", () => ({
  default: ({ label, series }: { label: string; series: { ts: string; value: number }[] }) => (
    <div data-testid="price-chart" data-count={series.length}>
      {label}
    </div>
  ),
}));
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import MarketOverview from "./MarketOverview";

describe("MarketOverview behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listCompanies.mockResolvedValue({
      ok: true,
      data: [
        {
          symbol: "DANGCEM",
          name: "Dangote Cement",
          exchange: "NGX",
          country_code: "NG",
          sector: "materials",
          industry: "Cement",
          currency: "NGN",
          website: null,
          description: null,
          is_featured: true,
          sort_order: 1,
        },
      ],
    });
    // Intentionally return unsorted (descending) rows to guard chronological sorting bug.
    mocks.listIndexSeries.mockResolvedValue({
      ok: true,
      data: [
        {
          market: "NG",
          country_name: "Nigeria",
          index_code: "CEM",
          index_name: "Cement Producer Index",
          category: "cement_concrete",
          period_start: "2025-02-01",
          period_label: "Feb 2025",
          index_value: 120,
          base_period: "2020=100",
          publisher: "NBS",
          source_url: "https://example.com/nbs",
          licence_name: "Open",
          attribution_text: null,
        },
        {
          market: "NG",
          country_name: "Nigeria",
          index_code: "CEM",
          index_name: "Cement Producer Index",
          category: "cement_concrete",
          period_start: "2025-01-01",
          period_label: "Jan 2025",
          index_value: 100,
          base_period: "2020=100",
          publisher: "NBS",
          source_url: "https://example.com/nbs",
          licence_name: "Open",
          attribution_text: null,
        },
      ],
    });
    mocks.listMarketProfiles.mockResolvedValue([
      { country_code: "NG", country_name: "Nigeria", region: "Africa", currency_code: "NGN" },
    ]);
    mocks.fetchProviderStatus.mockResolvedValue({
      ok: true,
      data: { configured: false, providers: [] },
    });
  });

  it("sorts unsorted index series chronologically and shows positive change", async () => {
    render(
      <MemoryRouter>
        <MarketOverview />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("price-chart")).toBeInTheDocument();
    });

    expect(screen.getByText("+20.00%")).toBeInTheDocument();
    expect(screen.getByText("Live share prices are not available at the moment")).toBeInTheDocument();
    // Visitors never see configuration setting names.
    expect(document.body.textContent ?? "").not.toMatch(/_API_KEY|edge function secret/i);
    expect(screen.getByRole("link", { name: /Stock Market/i })).toHaveAttribute(
      "href",
      "/market-intelligence/stocks",
    );
  });

  it("renders an honest error state when loading fails", async () => {
    mocks.listCompanies.mockRejectedValueOnce(new Error("Database offline"));
    render(
      <MemoryRouter>
        <MarketOverview />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("We couldn't load market intelligence right now")).toBeInTheDocument();
      // The raw error is for the console, not the visitor.
      expect(screen.queryByText(/Database offline/i)).toBeNull();
    });
  });
});
