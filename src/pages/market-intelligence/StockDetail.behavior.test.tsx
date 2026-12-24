import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  getCompany: vi.fn(),
  fetchProviderStatus: vi.fn(),
  fetchQuotes: vi.fn(),
  fetchCandles: vi.fn(),
  listCachedCandles: vi.fn(),
  listCompanies: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/market-intelligence/CandleChart", () => ({
  default: ({ label }: { label: string }) => <div data-testid="candle-chart">{label}</div>,
}));

import StockDetail from "./StockDetail";

describe("StockDetail behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCompany.mockResolvedValue({
      ok: true,
      data: {
        symbol: "DANGCEM",
        name: "Dangote Cement",
        exchange: "NGX",
        country_code: "NG",
        sector: "materials",
        industry: "Cement",
        currency: "NGN",
        website: "https://example.com",
        description: "Cement producer across Africa.",
        is_featured: true,
        sort_order: 1,
      },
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
            is_delayed: false,
            as_of: "2025-02-01T10:00:00Z",
            fetched_at: "2025-02-01T10:05:00Z",
          },
        ],
      },
    });
    mocks.fetchCandles.mockResolvedValue({
      ok: true,
      data: {
        provider: "finnhub",
        candles: [
          { ts: "2025-01-01", open: 430, high: 440, low: 425, close: 435, volume: 100 },
          { ts: "2025-01-02", open: 435, high: 455, low: 432, close: 450, volume: 150 },
        ],
      },
    });
    mocks.listCachedCandles.mockResolvedValue([]);
    mocks.listCompanies.mockResolvedValue({
      ok: true,
      data: [
        {
          symbol: "BUACEMENT",
          name: "BUA Cement",
          exchange: "NGX",
          country_code: "NG",
          sector: "materials",
          industry: "Cement",
          currency: "NGN",
          website: null,
          description: null,
          is_featured: false,
          sort_order: 2,
        },
      ],
    });
  });

  it("loads company detail, renders candle chart, and refetches on range change", async () => {
    render(
      <MemoryRouter initialEntries={["/market-intelligence/stocks/dangcem"]}>
        <Routes>
          <Route path="/market-intelligence/stocks/:symbol" element={<StockDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("candle-chart")).toHaveTextContent("DANGCEM daily");
    });
    expect(screen.getByText("450.00")).toBeInTheDocument();
    expect(screen.getByText("BUACEMENT")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "1Y" }));
    await waitFor(() => {
      expect(mocks.fetchCandles).toHaveBeenCalledWith("DANGCEM", "1Y");
    });
  });

  it("shows not-tracked state for an unknown ticker", async () => {
    mocks.getCompany.mockResolvedValueOnce({ ok: true, data: null });
    render(
      <MemoryRouter initialEntries={["/market-intelligence/stocks/NOPE"]}>
        <Routes>
          <Route path="/market-intelligence/stocks/:symbol" element={<StockDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("No company tracked under NOPE")).toBeInTheDocument();
    });
  });
});
