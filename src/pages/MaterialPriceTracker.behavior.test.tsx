import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const mockFetchMaterials = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, isAdmin: false, loading: false })),
}));
vi.mock("@/components/estimation/MaterialPriceForecast", () => ({ default: () => null }));
vi.mock("@/components/estimation/PriceSubmissionForm", () => ({ default: () => null }));
vi.mock("@/lib/market/observations", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/market/observations")>();
  return {
    ...actual,
    fetchActiveAlerts: vi.fn().mockResolvedValue([]),
    fetchRecentObservations: vi.fn().mockResolvedValue([]),
  };
});
vi.mock("@/lib/project-intelligence", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/project-intelligence")>();
  return {
    ...actual,
    fetchMaterialsWithPrices: (...a: unknown[]) => mockFetchMaterials(...a),
    fetchMaterialPriceHistory: vi.fn().mockResolvedValue([]),
    updateMaterialPrice: vi.fn(),
  };
});

describe("MaterialPriceTracker page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMaterials.mockResolvedValue([
      {
        id: "m1",
        name: "Portland Cement 50kg",
        category: "masonry",
        unit: "bag",
        current_price: 9500,
        previous_price: 9000,
        change_pct: 5.5,
      },
      {
        id: "m2",
        name: "12mm Rebar",
        category: "structural_steel",
        unit: "length",
        current_price: 12000,
        previous_price: 12500,
        change_pct: -4,
      },
    ]);
  });

  async function renderTracker() {
    const Comp = (await import("@/pages/MaterialPriceTracker")).default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <Comp />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("loads materials and filters by search term", async () => {
    await renderTracker();
    await waitFor(() => {
      expect(screen.getByText("Portland Cement 50kg")).toBeInTheDocument();
      expect(screen.getByText("12mm Rebar")).toBeInTheDocument();
    });

    const search = screen.getByPlaceholderText(/search/i);
    fireEvent.change(search, { target: { value: "Cement" } });
    expect(screen.getByText("Portland Cement 50kg")).toBeInTheDocument();
    expect(screen.queryByText("12mm Rebar")).not.toBeInTheDocument();
  });

  it("hides admin-only price edit controls from non-admin visitors", async () => {
    await renderTracker();
    await waitFor(() => {
      expect(screen.getByText("Portland Cement 50kg")).toBeInTheDocument();
    });
    expect(screen.queryByTitle(/Edit price/i)).not.toBeInTheDocument();
  });
});
