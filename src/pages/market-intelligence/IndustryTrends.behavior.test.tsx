import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listIndexSeries: vi.fn(),
  listMarketRankings: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/market-intelligence/PriceChart", () => ({
  default: ({ label }: { label: string }) => <div data-testid="price-chart">{label}</div>,
}));
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import IndustryTrends from "./IndustryTrends";

describe("IndustryTrends behavioral", () => {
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
          index_value: 125,
          base_period: "2020=100",
          publisher: "NBS",
          source_url: null,
          licence_name: null,
          attribution_text: null,
        },
        {
          market: "GB",
          country_name: "United Kingdom",
          index_code: "STL",
          index_name: "Steel Index",
          category: "structural_steel",
          period_start: "2025-01-01",
          period_label: "Jan 2025",
          index_value: 100,
          base_period: "2020=100",
          publisher: "ONS",
          source_url: null,
          licence_name: null,
          attribution_text: null,
        },
        {
          market: "GB",
          country_name: "United Kingdom",
          index_code: "STL",
          index_name: "Steel Index",
          category: "structural_steel",
          period_start: "2025-02-01",
          period_label: "Feb 2025",
          index_value: 105,
          base_period: "2020=100",
          publisher: "ONS",
          source_url: null,
          licence_name: null,
          attribution_text: null,
        },
      ],
    });
    mocks.listMarketRankings.mockResolvedValue({
      ok: true,
      data: [
        {
          market_code: "NG",
          metric: "construction_output",
          value: 4200,
          unit: "USDm",
          source_name: "World Bank",
          source_url: "https://example.com/wb",
          as_of: "2025-01-01",
          confidence: "high",
        },
      ],
    });
  });

  it("orders largest movement first, shows rankings, and filters by category", async () => {
    render(
      <MemoryRouter>
        <IndustryTrends />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("price-chart")).toHaveTextContent("Cement Index (NG)");
    });
    expect(screen.getAllByText("+25.00%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("World Bank")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "structural_steel" },
    });
    expect(screen.getByTestId("price-chart")).toHaveTextContent("Steel Index (GB)");
    expect(screen.getAllByText("+5.00%").length).toBeGreaterThanOrEqual(1);
  });

  it("renders an honest error state when loading fails", async () => {
    mocks.listIndexSeries.mockRejectedValueOnce(new Error("Gateway timeout"));
    render(
      <MemoryRouter>
        <IndustryTrends />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Industry trends are unavailable")).toBeInTheDocument();
      expect(screen.getByText("Gateway timeout")).toBeInTheDocument();
    });
  });
});
