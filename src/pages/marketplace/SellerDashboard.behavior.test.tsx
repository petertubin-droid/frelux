import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockGetUser = vi.fn();
const mockFetchInquiries = vi.fn();
const mockNavigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getUser: () => mockGetUser() },
    from: (table: string) => {
      if (table === "marketplace_seller_profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "sp-1",
                  user_id: "s-1",
                  seller_type: "business",
                  business_name: "Apex Building Supplies",
                  business_phone: "+2348012345678",
                  business_address: "12 Marina Rd",
                  default_delivery_available: true,
                  default_pickup_available: true,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "marketplace_products") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          order: () => chain,
          range: async () => ({ data: [], count: 0, error: null }),
          then: (res: (v: unknown) => void) => res({ count: 0, error: null }),
        };
        return chain;
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              then: (res: (v: unknown) => void) => res({ count: 1, error: null }),
            }),
          }),
        }),
      };
    },
  },
}));
vi.mock("@/lib/marketplace-products", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace-products")>();
  return {
    ...actual,
    fetchInquiriesForSeller: (...a: unknown[]) => mockFetchInquiries(...a),
  };
});
vi.mock("@/components/marketplace/InquiryThread", () => ({ default: () => null }));

describe("SellerDashboard page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchInquiries.mockResolvedValue({ inquiries: [], total: 0 });
  });

  async function renderPage() {
    const Comp = (await import("@/pages/marketplace/SellerDashboard")).default;
    return render(
      <MemoryRouter>
        <ToastProvider>
          <Comp />
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("redirects unauthenticated visitors to /login", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    await renderPage();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/login");
    });
  });

  it("loads and displays seller business details for authenticated sellers", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "s-1", email: "seller@test.com" } } });
    await renderPage();
    await waitFor(() => {
      expect(screen.getAllByText("Apex Building Supplies").length).toBeGreaterThan(0);
    });
  });

  it("remains usable even when inquiry inbox fetch fails", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "s-1", email: "seller@test.com" } } });
    mockFetchInquiries.mockRejectedValue(new Error("inbox down"));
    await renderPage();
    await waitFor(() => {
      expect(screen.getAllByText("Apex Building Supplies").length).toBeGreaterThan(0);
    });
  });
});
