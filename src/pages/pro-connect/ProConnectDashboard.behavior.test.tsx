import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockUseAuth = vi.fn();
const mockGetMyProProfile = vi.fn();
const mockGetServices = vi.fn();
const mockGetLocations = vi.fn();
const mockGetPortfolio = vi.fn();
const mockGetReviews = vi.fn();
const mockGetConvos = vi.fn();
const mockGetUnread = vi.fn();
const mockGetVerifReqs = vi.fn();
const mockUpdateProProfile = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("@/components/pro-connect/ProCredentialManager", () => ({
  ProCredentialManager: () => <div data-testid="cred-manager" />,
}));
vi.mock("@/components/pro-connect/WorkerSafetyNotice", () => ({
  default: () => null,
}));
vi.mock("@/lib/pro-connect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pro-connect")>();
  return {
    ...actual,
    getMyProProfile: (...a: unknown[]) => mockGetMyProProfile(...a),
    getProProfileServices: (...a: unknown[]) => mockGetServices(...a),
    getProProfileLocations: (...a: unknown[]) => mockGetLocations(...a),
    getProPortfolio: (...a: unknown[]) => mockGetPortfolio(...a),
    getProReviews: (...a: unknown[]) => mockGetReviews(...a),
    getMyConversations: (...a: unknown[]) => mockGetConvos(...a),
    getUnreadCount: (...a: unknown[]) => mockGetUnread(...a),
    getMyVerificationRequests: (...a: unknown[]) => mockGetVerifReqs(...a),
    updateProProfile: (...a: unknown[]) => mockUpdateProProfile(...a),
    checkProLevelEligibility: vi.fn().mockResolvedValue(false),
  };
});
vi.mock("@/lib/marketplace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace")>();
  return {
    ...actual,
    fetchMyBids: vi.fn().mockResolvedValue([]),
    fetchMyOrders: vi.fn().mockResolvedValue([]),
  };
});

describe("ProConnectDashboard page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServices.mockResolvedValue([]);
    mockGetLocations.mockResolvedValue([]);
    mockGetPortfolio.mockResolvedValue([]);
    mockGetReviews.mockResolvedValue([]);
    mockGetConvos.mockResolvedValue([]);
    mockGetUnread.mockResolvedValue(0);
    mockGetVerifReqs.mockResolvedValue([]);
  });

  async function renderPage() {
    const Comp = (await import("@/pages/pro-connect/ProConnectDashboard"))
      .default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <Comp />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("prompts signed-out users to sign in", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    await renderPage();
    expect(
      screen.getByText(/Sign in to access your dashboard/i),
    ).toBeInTheDocument();
  });

  it("shows the create-profile CTA only when the user has no pro profile", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "u@test.com" },
      loading: false,
    });
    mockGetMyProProfile.mockResolvedValue(null);
    await renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/No professional profile found/i),
      ).toBeInTheDocument();
    });
  });

  it("treats a rejected profile fetch as an outage with Try again, not a missing profile (regression)", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "u@test.com" },
      loading: false,
    });
    mockGetMyProProfile.mockRejectedValue(new Error("transient outage"));
    await renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/We could not load your dashboard/i),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/No professional profile found/i)).toBeNull();
    expect(
      screen.getByRole("button", { name: /Try again/i }),
    ).toBeInTheDocument();
  });

  it("loads pro dashboard resiliently when secondary fetches fail and toggles verification form", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "pro@test.com" },
      loading: false,
    });
    mockGetMyProProfile.mockResolvedValue({
      id: "pro-1",
      user_id: "u1",
      slug: "swift-builders",
      business_name: "Swift Builders Ltd",
      verification_status: "unverified",
      is_listed: true,
      pro_level: 1,
      rating_avg: 4.5,
      rating_count: 2,
      created_at: "2026-10-01T00:00:00Z",
    });
    mockGetReviews.mockRejectedValue(new Error("reviews error"));
    mockGetConvos.mockRejectedValue(new Error("convos error"));

    await renderPage();
    await waitFor(() => {
      expect(screen.getAllByText("Swift Builders Ltd").length).toBeGreaterThan(
        0,
      );
    });

    const btn = screen.getByRole("button", { name: /Request Verification/i });
    fireEvent.click(btn);
    expect(
      screen.getByRole("button", { name: /^Cancel$/i }),
    ).toBeInTheDocument();
  });

  it("lets a professional toggle search engine visibility on and off", async () => {
    mockGetMyProProfile.mockResolvedValue({
      id: "pro-vis",
      user_id: "u1",
      slug: "kingjoe",
      display_name: "Kingjoe",
      business_name: "Kingjoe Interiors",
      bio: "Professional painter and POP installer serving Owerri and Imo State.",
      profile_image_url: "https://cdn.example.com/p1/me.jpg",
      category_id: "cat-paint",
      service_area_text: "Owerri, Imo",
      verification_status: "verified",
      is_listed: true,
      allow_search_indexing: true,
      seo_indexable: true,
      rating_avg: 0,
      rating_count: 0,
      created_at: "2026-10-01T00:00:00Z",
    });
    mockUpdateProProfile.mockResolvedValue(true);

    await renderPage();
    await waitFor(() => {
      expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    });
    expect(
      screen.getByText(/Your verified profile can appear in Google and AI search/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch"));
    await waitFor(() => {
      expect(mockUpdateProProfile).toHaveBeenCalledWith("pro-vis", {
        allow_search_indexing: false,
      });
      expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    });
    expect(
      screen.getByText(/Hidden from Google and AI search at your request/i),
    ).toBeInTheDocument();
  });
});
