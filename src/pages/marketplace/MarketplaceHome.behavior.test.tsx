import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockFetchListings = vi.fn();
const mockSearchProducts = vi.fn();
const mockFetchProductCategories = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/map/MapPanel", () => ({ MapPanel: () => null }));
vi.mock("@/components/ui/LocationPicker", () => ({ default: () => null }));
vi.mock("@/lib/marketplace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace")>();
  return {
    ...actual,
    fetchListings: (...a: unknown[]) => mockFetchListings(...a),
  };
});
vi.mock("@/lib/marketplace-products", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace-products")>();
  return {
    ...actual,
    searchProducts: (...a: unknown[]) => mockSearchProducts(...a),
    fetchProductCategories: (...a: unknown[]) => mockFetchProductCategories(...a),
  };
});

describe("MarketplaceHome page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchProductCategories.mockResolvedValue([]);
    mockSearchProducts.mockResolvedValue({
      products: [
        {
          id: "prod-1",
          title: "Dangote Cement 50kg",
          price: 9500,
          currency: "NGN",
          condition: "new",
          listing_kind: "product",
          images: [],
          seller_id: "s1",
          status: "active",
          created_at: "2026-11-01T00:00:00Z",
        },
      ],
      total: 1,
    });
    mockFetchListings.mockResolvedValue({
      listings: [
        {
          id: "job-1",
          title: "Duplex Exterior Repaint",
          project_type: "painting",
          status: "open",
          budget_min: 100000,
          budget_max: 250000,
          currency: "NGN",
          bid_count: 2,
          location_city: "Lagos",
          location_state: "Lagos",
          created_at: "2026-11-02T00:00:00Z",
        },
      ],
      total: 1,
    });
  });

  async function renderPage(initialEntries = ["/marketplace"]) {
    const Comp = (await import("@/pages/marketplace/MarketplaceHome")).default;
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <ToastProvider>
          <Comp />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("loads marketplace listings and products without crashing", async () => {
    await renderPage();
    await waitFor(() => {
      expect(mockFetchListings).toHaveBeenCalled();
    });
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toContain(
      "/marketplace/",
    );
  });

  it("shows a recoverable error message instead of hanging when listings fail to load", async () => {
    mockFetchListings.mockRejectedValue(new Error("offline"));
    mockSearchProducts.mockRejectedValue(new Error("offline"));
    await renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/could not load/i),
      ).toBeInTheDocument();
    });
  });
});
