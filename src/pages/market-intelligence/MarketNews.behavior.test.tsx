import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listNews: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import MarketNews from "./MarketNews";

describe("MarketNews behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listNews.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "n1",
          headline: "Steel tariffs announced",
          summary: "Industry impact summary.",
          url: "https://example.com/steel",
          source_name: "Financial Times",
          source_url: "https://ft.example.com",
          category: "policy",
          symbol: null,
          market_code: "GB",
          published_at: "2025-02-01T00:00:00Z",
        },
      ],
    });
  });

  it("loads attributed news and refetches when category pill is clicked", async () => {
    render(
      <MemoryRouter>
        <MarketNews />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Steel tariffs announced" })).toHaveAttribute(
        "href",
        "https://example.com/steel",
      );
    });
    expect(screen.getByRole("link", { name: "Financial Times" })).toHaveAttribute(
      "href",
      "https://ft.example.com",
    );

    const policyBtn = screen.getByRole("button", { name: "policy" });
    fireEvent.click(policyBtn);
    await waitFor(() => {
      expect(mocks.listNews).toHaveBeenCalledWith({ limit: 40, category: "policy" });
    });
    expect(policyBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("shows honest error state when news API returns ok: false", async () => {
    mocks.listNews.mockResolvedValueOnce({ ok: false, message: "Feed unavailable" });
    render(
      <MemoryRouter>
        <MarketNews />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("News is unavailable")).toBeInTheDocument();
      expect(screen.getByText("Feed unavailable")).toBeInTheDocument();
    });
  });
});
