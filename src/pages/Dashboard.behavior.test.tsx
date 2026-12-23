import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockUseAuth = vi.fn();
const mockVerifyNowPayments = vi.fn();
const mockFetchUserProjects = vi.fn();
const mockFetchFavoriteColors = vi.fn();
const mockFetchRecentlyViewedColors = vi.fn();
const mockFetchUserCryptoInvoices = vi.fn();
const mockFetchUserVerifiedDocuments = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("@/lib/payments/nowpayments", () => ({
  verifyNowPaymentsInvoice: (...args: unknown[]) => mockVerifyNowPayments(...args),
}));
vi.mock("@/lib/queries", () => ({
  fetchUserProjects: (...args: unknown[]) => mockFetchUserProjects(...args),
  fetchFavoriteColors: (...args: unknown[]) => mockFetchFavoriteColors(...args),
  fetchRecentlyViewedColors: (...args: unknown[]) => mockFetchRecentlyViewedColors(...args),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/billing/queries", () => ({
  fetchUserCryptoInvoices: (...args: unknown[]) => mockFetchUserCryptoInvoices(...args),
}));
vi.mock("@/lib/document-verify", () => ({
  fetchUserVerifiedDocuments: (...args: unknown[]) => mockFetchUserVerifiedDocuments(...args),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: async () => ({
            data: [
              {
                id: "cp-1",
                name: "Lekki Terrace",
                status: "completed",
                progress_percentage: 100,
                total_project_cost: 5000000,
                currency_symbol: "₦",
                updated_at: "2026-11-01T00:00:00.000Z",
              },
            ],
          }),
        }),
      }),
    }),
  },
}));

describe("Dashboard page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchUserProjects.mockResolvedValue({
      data: [
        {
          id: "p1",
          name: "Living Room Paint",
          project_type: "paint_calc",
          updated_at: "2026-11-10T00:00:00.000Z",
          project_data: {},
        },
      ],
      error: null,
    });
    mockFetchFavoriteColors.mockResolvedValue({ data: [], error: null });
    mockFetchRecentlyViewedColors.mockResolvedValue({ data: [], error: null });
    mockFetchUserCryptoInvoices.mockResolvedValue([]);
    mockFetchUserVerifiedDocuments.mockResolvedValue([]);
    mockVerifyNowPayments.mockResolvedValue({
      success: true,
      status: "Confirmed",
      activated: true,
    });
  });

  async function renderDashboard(initialEntries = ["/dashboard"]) {
    const Dashboard = (await import("@/pages/Dashboard")).default;
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <ToastProvider>
          <Dashboard />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("prompts signed-out visitors to sign in", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false, refreshProfile: vi.fn() });
    await renderDashboard();
    expect(screen.getByRole("link", { name: /Sign In/i })).toBeInTheDocument();
  });

  it("loads signed-in sections resiliently even when one query rejects", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "builder@example.com" },
      loading: false,
      refreshProfile: vi.fn(),
    });
    mockFetchFavoriteColors.mockRejectedValue(new Error("network down"));

    await renderDashboard();
    await waitFor(() => {
      expect(screen.getAllByText("Living Room Paint").length).toBeGreaterThan(0);
      expect(screen.getByText("Lekki Terrace")).toBeInTheDocument();
    });
  });

  it("handles crypto payment invoice verification and tolerates rejected invoice reload (regression)", async () => {
    const refreshProfile = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "builder@example.com" },
      loading: false,
      refreshProfile,
    });
    mockFetchUserCryptoInvoices.mockRejectedValue(new Error("temporary outage"));

    await renderDashboard([
      "/dashboard?payment=nowpayments_success&orderId=FRX-123",
    ]);

    await waitFor(() => {
      expect(mockVerifyNowPayments).toHaveBeenCalledWith("FRX-123");
      expect(refreshProfile).toHaveBeenCalled();
    });
    expect(screen.getAllByText("Living Room Paint").length).toBeGreaterThan(0);
  });
});
