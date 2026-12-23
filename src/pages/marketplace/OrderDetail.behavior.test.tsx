import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const mockUseAuth = vi.fn();
const mockFetchOrder = vi.fn();
const mockFetchMilestones = vi.fn();
const mockUpdateOrderStatus = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock("@/components/pro-connect/WorkerSafetyNotice", () => ({ default: () => null }));
vi.mock("@/components/escrow/ClientIdentityCard", () => ({ default: () => null }));
vi.mock("@/components/escrow/MilestoneSafetyActions", () => ({ default: () => null }));
vi.mock("@/components/marketplace/OrderDisputePanel", () => ({ default: () => null }));
vi.mock("@/lib/marketplace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketplace")>();
  return {
    ...actual,
    fetchOrder: (...a: unknown[]) => mockFetchOrder(...a),
    fetchMilestones: (...a: unknown[]) => mockFetchMilestones(...a),
    updateOrderStatus: (...a: unknown[]) => mockUpdateOrderStatus(...a),
  };
});
vi.mock("@/lib/escrow-client", () => ({
  fetchOrderPayments: vi.fn().mockResolvedValue([]),
  approveAndReleaseMilestone: vi.fn(),
  summariseOrderPayments: vi.fn(() => ({
    held: 0,
    released: 0,
    refunded: 0,
    pending: 0,
  })),
}));
vi.mock("@/lib/order-disputes", () => ({
  loadOrderDispute: vi.fn().mockResolvedValue(null),
}));

describe("OrderDetail page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMilestones.mockResolvedValue([]);
    mockUpdateOrderStatus.mockResolvedValue(undefined);
  });

  async function renderOrder(id = "ord-1") {
    const Comp = (await import("@/pages/marketplace/OrderDetail")).default;
    return render(
      <MemoryRouter initialEntries={[`/marketplace/orders/${id}`]}>
        <ToastProvider>
          <Routes>
            <Route path="/marketplace/orders/:id" element={<Comp />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
  }

  it("asks signed-out visitors to sign in with redirect back to the order", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    await renderOrder("ord-9");
    expect(screen.getByText(/Sign in to see this order/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Sign in$/i })).toHaveAttribute(
      "href",
      "/login?redirect=/marketplace/orders/ord-9",
    );
  });

  it("lets the assigned pro advance pending_start order and shows error if transition fails", async () => {
    mockUseAuth.mockReturnValue({ user: { id: "pro-user", email: "p@test.com" }, loading: false });
    mockFetchOrder.mockResolvedValue({
      id: "ord-1",
      client_id: "client-user",
      status: "pending_start",
      payment_status: "unpaid",
      agreed_price: 200000,
      currency: "NGN",
      created_at: "2026-11-01T00:00:00Z",
      listing: { title: "Interior Plastering" },
      pro_profile: { user_id: "pro-user", business_name: "BuildPro" },
    });
    mockUpdateOrderStatus.mockRejectedValueOnce(new Error("invalid transition"));

    await renderOrder("ord-1");
    const btn = await screen.findByRole("button", { name: /Start work/i });
    fireEvent.click(btn);
    await waitFor(() => {
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith("ord-1", "in_progress");
      expect(screen.getByText(/not accepted/i)).toBeInTheDocument();
    });
  });

  it("shows recoverable load error when fetchOrder rejects", async () => {
    mockUseAuth.mockReturnValue({ user: { id: "client-user", email: "c@test.com" }, loading: false });
    mockFetchOrder.mockRejectedValue(new Error("network down"));

    await renderOrder("ord-2");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Try again|Retry/i })).toBeInTheDocument();
    });
  });
});
