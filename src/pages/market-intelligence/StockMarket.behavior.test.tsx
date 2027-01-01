import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listCompanies: vi.fn(),
  fetchProviderStatus: vi.fn(),
  fetchQuotes: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import StockMarket from "./StockMarket";

const COMPANIES = [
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
  {
    symbol: "JULBER",
    name: "Julius Berger",
    exchange: "NGX",
    country_code: "NG",
    sector: "engineering",
    industry: "EPC",
    currency: "NGN",
    website: null,
    description: null,
    is_featured: false,
    sort_order: 2,
  },
];

describe("StockMarket behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.listCompanies.mockResolvedValue({ ok: true, data: COMPANIES });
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
            symbol: "DANGCEM",
            price: 450,
            previous_close: 440,
            change_abs: 10,
            change_pct: 2.27,
            day_high: 455,
            day_low: 442,
            volume: 100000,
            market_cap: 7500000000000,
            currency: "NGN",
            exchange: "NGX",
            provider: "finnhub",
            is_delayed: true,
            as_of: "2025-02-01T10:00:00Z",
            fetched_at: "2025-02-01T10:05:00Z",
          },
        ],
      },
    });
  });

  it("filters by search and sector, toggles comparison and persists watchlist", async () => {
    render(
      <MemoryRouter>
        <StockMarket />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Dangote Cement")).toBeInTheDocument();
      expect(screen.getByText("Julius Berger")).toBeInTheDocument();
    });

    // Compare button adds side-by-side section
    fireEvent.click(screen.getByRole("button", { name: "Compare DANGCEM" }));
    expect(screen.getByText("Comparison")).toBeInTheDocument();

    // Watchlist button persists to localStorage
    fireEvent.click(screen.getByRole("button", { name: "Add DANGCEM to watchlist" }));
    expect(JSON.parse(localStorage.getItem("frelux.mi.watchlist") || "[]")).toEqual(["DANGCEM"]);
    expect(screen.getByText("Watchlist")).toBeInTheDocument();

    // Sector filter narrows rows
    fireEvent.change(screen.getByLabelText("Sector"), { target: { value: "engineering" } });
    const table = screen.getByRole("table");
    expect(within(table).queryByText("Dangote Cement")).not.toBeInTheDocument();
    expect(within(table).getByText("Julius Berger")).toBeInTheDocument();

    // Search filter shows empty state when no match
    fireEvent.change(screen.getByPlaceholderText("Search by name or ticker"), {
      target: { value: "ZZZNOPE" },
    });
    expect(screen.getByText("No company matches that search.")).toBeInTheDocument();
  });

  it("shows provider notice when no market data provider is configured", async () => {
    mocks.fetchProviderStatus.mockResolvedValueOnce({
      ok: true,
      data: { configured: false, providers: [] },
    });
    render(
      <MemoryRouter>
        <StockMarket />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Prices are not connected")).toBeInTheDocument();
    });
    expect(mocks.fetchQuotes).not.toHaveBeenCalled();
  });

  it("never shows a visitor the server's configuration setting names", async () => {
    // An older market-stocks function returned the secret names in its message.
    mocks.fetchProviderStatus.mockResolvedValueOnce({
      ok: true,
      data: {
        configured: false,
        providers: [],
        message:
          "No market data provider key is configured. Quotes and candles are unavailable until FINNHUB_API_KEY, FMP_API_KEY, TWELVE_DATA_API_KEY or ALPHA_VANTAGE_API_KEY is set as an edge function secret.",
      },
    });
    render(
      <MemoryRouter>
        <StockMarket />
      </MemoryRouter>,
    );
    await screen.findByText("Prices are not connected");
    expect(
      screen.getByText(/Live share prices are not available at the moment/),
    ).toBeInTheDocument();
    expect(document.body.textContent ?? "").not.toMatch(
      /API_KEY|edge function secret|provider key/i,
    );
  });

  it("shows a plain message, not the raw error, when the company list fails", async () => {
    mocks.listCompanies.mockRejectedValueOnce(new Error("relation market_companies does not exist"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <MemoryRouter>
        <StockMarket />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("We couldn't load the stock market table right now"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/market_companies/)).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
