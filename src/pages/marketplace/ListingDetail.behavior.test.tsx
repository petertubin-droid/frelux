import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockFetchListing = vi.fn();
const mockFetchBids = vi.fn();
const mockIncrementView = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: { id: "u-owner", email: "o@test.com" }, profile: { id: "u-owner" }, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/marketplace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace")>();
  return {
    ...actual,
    fetchListing: (...a: unknown[]) => mockFetchListing(...a),
    fetchBidsForListing: (...a: unknown[]) => mockFetchBids(...a),
    incrementListingView: (...a: unknown[]) => mockIncrementView(...a),
  };
});

describe("ListingDetail page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIncrementView.mockResolvedValue(undefined);
    mockFetchBids.mockResolvedValue([
      {
        id: "bid-1",
        pro_profile_id: "pro-1",
        price: 180000,
        timeline_days: 7,
        message: "Ready to start Monday.",
        status: "pending",
        created_at: "2026-11-05T00:00:00Z",
        pro_profile: { business_name: "Prime Painters", slug: "prime-painters", rating: 4.8 },
      },
    ]);
  });

  async function renderDetail(id = "lst-1") {
    const Comp = (await import("@/pages/marketplace/ListingDetail")).default;
    return render(
      <MemoryRouter initialEntries={[`/marketplace/${id}`]}>
        <ToastProvider>
          <Routes>
            <Route path="/marketplace/:id" element={<Comp />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("renders listing details, bids, and increments view count once", async () => {
    mockFetchListing.mockResolvedValue({
      id: "lst-1",
      user_id: "u-owner",
      title: "Roof Waterproofing Project",
      description: "Seal flat concrete roof terrace.",
      project_type: "waterproofing",
      status: "open",
      budget_min: 150000,
      budget_max: 250000,
      currency: "NGN",
      bid_count: 1,
      location_city: "Abuja",
      location_state: "FCT",
      created_at: "2026-11-01T00:00:00Z",
    });

    await renderDetail("lst-1");
    await waitFor(() => {
      expect(screen.getAllByText("Roof Waterproofing Project").length).toBeGreaterThan(0);
      expect(screen.getByText("Prime Painters")).toBeInTheDocument();
    });
    expect(mockIncrementView).toHaveBeenCalledTimes(1);
    expect(mockIncrementView).toHaveBeenCalledWith("lst-1");
  });

  it("shows not-found state cleanly when listing does not exist", async () => {
    mockFetchListing.mockResolvedValue(null);
    await renderDetail("missing");
    await waitFor(() => {
      expect(screen.getByText(/no longer available/i)).toBeInTheDocument();
    });
  });

  it("shows listing even if bids fail to load", async () => {
    mockFetchListing.mockResolvedValue({
      id: "lst-2",
      user_id: "u-other",
      title: "Fence Painting Job",
      description: "Two coats exterior.",
      project_type: "painting",
      status: "open",
      budget_min: 50000,
      budget_max: 80000,
      currency: "NGN",
      bid_count: 3,
      created_at: "2026-11-01T00:00:00Z",
    });
    mockFetchBids.mockRejectedValue(new Error("bids unavailable"));

    await renderDetail("lst-2");
    await waitFor(() => {
      expect(screen.getAllByText("Fence Painting Job").length).toBeGreaterThan(0);
    });
  });
});
