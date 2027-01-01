import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listCompanies: vi.fn(),
  fetchQuotes: vi.fn(),
  fetchCandles: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/market-intelligence/CandleChart", () => ({
  default: ({ label }: { label: string }) => <div data-testid="candle-chart">{label}</div>,
}));

import CompanyProfile from "./CompanyProfile";

describe("CompanyProfile behavioral", () => {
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
          website: "https://example.com",
          description: "Cement producer.",
          is_featured: true,
          sort_order: 1,
        },
      ],
    });
    mocks.fetchQuotes.mockResolvedValue({
      ok: true,
      data: {
        configured: true,
        quotes: [
          {
            symbol: "DANGCEM",
            price: null,
            previous_close: null,
            change_abs: null,
            change_pct: null,
            day_high: null,
            day_low: null,
            volume: null,
            market_cap: null,
            currency: "NGN",
            exchange: "NGX",
            provider: "finnhub",
            is_delayed: true,
            as_of: null,
            fetched_at: "2025-02-01T00:00:00Z",
          },
        ],
      },
    });
    mocks.fetchCandles.mockResolvedValue({
      ok: true,
      data: {
        candles: [{ ts: "2025-01-01", open: 400, high: 410, low: 395, close: 405, volume: 100 }],
        message: null,
      },
    });
  });

  it("shows Unavailable instead of null currency when quote.price is null and refetches on range switch", async () => {
    render(
      <MemoryRouter initialEntries={["/market-intelligence/companies/dangcem"]}>
        <Routes>
          <Route path="/market-intelligence/companies/:symbol" element={<CompanyProfile />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("candle-chart")).toHaveTextContent("DANGCEM daily");
    });

    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/null NGN/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "3M" }));
    await waitFor(() => {
      expect(mocks.fetchCandles).toHaveBeenCalledWith("DANGCEM", "3M");
    });
  });

  it("renders unavailable error state instead of not-found when fetch throws", async () => {
    mocks.listCompanies.mockRejectedValueOnce(new Error("Backend timeout"));
    render(
      <MemoryRouter initialEntries={["/market-intelligence/companies/dangcem"]}>
        <Routes>
          <Route path="/market-intelligence/companies/:symbol" element={<CompanyProfile />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("We couldn't load this company profile right now")).toBeInTheDocument();
      // The raw error is for the console, not the visitor.
      expect(screen.queryByText(/Backend timeout/i)).toBeNull();
    });
    expect(screen.queryByText("Company not found")).not.toBeInTheDocument();
  });

  it("renders not-found message when symbol is absent from registry", async () => {
    render(
      <MemoryRouter initialEntries={["/market-intelligence/companies/missing"]}>
        <Routes>
          <Route path="/market-intelligence/companies/:symbol" element={<CompanyProfile />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Company not found")).toBeInTheDocument();
    });
  });
});
