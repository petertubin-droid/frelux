import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  listCompanies: vi.fn(),
  fetchProviderStatus: vi.fn(),
  fetchQuotes: vi.fn(),
}));

vi.mock("@/lib/market-intelligence/data", () => mocks);
vi.mock("@/components/seo/SeoSections", () => ({ FaqSection: () => null }));

import Companies from "./Companies";

describe("Companies behavioral", () => {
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
      ],
    });
    mocks.fetchProviderStatus.mockResolvedValue({
      ok: true,
      data: { configured: false, providers: [] },
    });
  });

  it("renders company cards and filters them by sector button", async () => {
    render(
      <MemoryRouter>
        <Companies />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Dangote Cement")).toBeInTheDocument();
      expect(screen.getByText("Julius Berger")).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: /Dangote Cement/i }),
    ).toHaveAttribute("href", "/market-intelligence/companies/dangcem");

    const engBtn = screen.getByRole("button", { name: "engineering" });
    fireEvent.click(engBtn);
    expect(engBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Dangote Cement")).not.toBeInTheDocument();
    expect(screen.getByText("Julius Berger")).toBeInTheDocument();
  });

  it("renders unavailable message on load failure", async () => {
    mocks.listCompanies.mockRejectedValueOnce(new Error("Registry down"));
    render(
      <MemoryRouter>
        <Companies />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("We couldn't load the company list right now")).toBeInTheDocument();
      // The raw error is for the console, not the visitor.
      expect(screen.queryByText(/Registry down/i)).toBeNull();
    });
  });
});
