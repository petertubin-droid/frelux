import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listCompanies: vi.fn(),
  fetchProviderStatus: vi.fn(),
  fetchQuotes: vi.fn(),
  listNews: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import InvestmentInsights from "./InvestmentInsights";

describe("InvestmentInsights behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listCompanies.mockResolvedValue({
      ok: true,
      data: [
        {
          symbol: "SMALL",
          name: "Small Builder",
          exchange: "NGX",
          country_code: "NG",
          sector: "materials",
          industry: "Cement",
          currency: "NGN",
          website: null,
          description: null,
          is_featured: false,
          sort_order: 1,
        },
        {
          symbol: "BIG",
          name: "Big Cement Corp",
          exchange: "LSE",
          country_code: "GB",
          sector: "materials",
          industry: "Cement",
          currency: "GBP",
          website: null,
          description: null,
          is_featured: true,
          sort_order: 2,
        },
      ],
    });
    mocks.fetchProviderStatus.mockResolvedValue({
      ok: true,
      data: { configured: true, providers: [] },
    });
    mocks.fetchQuotes.mockResolvedValue({
      ok: true,
      data: {
        configured: true,
        quotes: [
          {
            symbol: "SMALL",
            price: 10,
            previous_close: 10,
            change_abs: 0,
            change_pct: -1.5,
            day_high: null,
            day_low: null,
            volume: null,
            market_cap: 100000000,
            currency: "NGN",
            exchange: "NGX",
            provider: "finnhub",
            is_delayed: true,
            as_of: null,
            fetched_at: "2025-02-01T00:00:00Z",
          },
          {
            symbol: "BIG",
            price: 20,
            previous_close: 19,
            change_abs: 1,
            change_pct: 5.2,
            day_high: null,
            day_low: null,
            volume: null,
            market_cap: 9000000000,
            currency: "GBP",
            exchange: "LSE",
            provider: "finnhub",
            is_delayed: true,
            as_of: null,
            fetched_at: "2025-02-01T00:00:00Z",
          },
        ],
      },
    });
    mocks.listNews.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "n1",
          headline: "Cement output expands",
          summary: "Q4 update.",
          url: "https://example.com/article",
          source_name: "Reuters",
          source_url: null,
          category: "materials",
          symbol: null,
          market_code: "NG",
          published_at: "2025-02-01T00:00:00Z",
        },
      ],
    });
  });

  it("ranks companies by market cap and displays attributed coverage and disclaimer", async () => {
    render(
      <MemoryRouter>
        <InvestmentInsights />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Largest by reported market capitalisation")).toBeInTheDocument();
    });

    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Big Cement Corp");
    expect(rows[2]).toHaveTextContent("Small Builder");
    expect(screen.getByText("Cement output expands")).toBeInTheDocument();
    expect(screen.getByText(/not investment advice/i)).toBeInTheDocument();
  });

  it("renders unavailable message when fetch rejects", async () => {
    mocks.listCompanies.mockRejectedValueOnce(new Error("Network error"));
    render(
      <MemoryRouter>
        <InvestmentInsights />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("We couldn't load investment context right now")).toBeInTheDocument();
      // The raw error is for the console, not the visitor.
      expect(screen.queryByText(/Network error/i)).toBeNull();
    });
  });
});
