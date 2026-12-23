import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch S9: a marketplace order as the client and the professional
// use it. The page and the payment summary are real; the order reads/writes,
// the escrow calls and the identity/safety widgets' Supabase are mocked.

const auth = vi.hoisted(() => ({
  current: { user: null as null | { id: string } },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));

const mk = vi.hoisted(() => ({
  fetchOrder: vi.fn(),
  fetchMilestones: vi.fn(),
  updateMilestone: vi.fn(),
  approveMilestone: vi.fn(),
  updateOrderStatus: vi.fn(),
  submitOrderReview: vi.fn(),
  createMilestone: vi.fn(),
}));
vi.mock("@/lib/marketplace", () => mk);

const escrow = vi.hoisted(() => ({
  approveAndReleaseMilestone: vi.fn(),
  fundOrderWithEscrow: vi.fn(),
  fetchOrderPayments: vi.fn(),
  startEscrowCheckout: vi.fn(),
}));
vi.mock("@/lib/marketplace/escrow-bridge", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/marketplace/escrow-bridge")>();
  return {
    ...actual,
    approveAndReleaseMilestone: escrow.approveAndReleaseMilestone,
    fundOrderWithEscrow: escrow.fundOrderWithEscrow,
    fetchOrderPayments: escrow.fetchOrderPayments,
  };
});
vi.mock("@/lib/payments/escrow-client", () => ({
  startEscrowCheckout: escrow.startEscrowCheckout,
}));
vi.mock("@/lib/marketplace-disputes", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/marketplace-disputes")>();
  return { ...actual, loadOrderDispute: vi.fn(async () => null) };
});
vi.mock("@/lib/supabase", () => {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in", "is"])
    q[m] = () => q;
  q.maybeSingle = async () => ({ data: null, error: null });
  q.single = async () => ({ data: null, error: null });
  q.then = (ok: (r: unknown) => unknown) => ok({ data: [], error: null });
  return {
    supabase: {
      from: () => q,
      auth: { getUser: async () => ({ data: { user: null } }) },
      functions: { invoke: async () => ({ data: null, error: null }) },
      storage: { from: () => ({ upload: async () => ({}) }) },
    },
  };
});

import OrderDetail from "@/pages/marketplace/OrderDetail";

const CLIENT = "client-1";
const PRO = "pro-user-1";

function order(over: Record<string, unknown> = {}) {
  return {
    id: "ord-1",
    order_number: "MKT-0042",
    listing_id: "l1",
    bid_id: "b1",
    client_id: CLIENT,
    pro_profile_id: "pp1",
    agreed_price: 300000,
    currency: "NGN",
    agreed_timeline_days: 14,
    payment_status: "unpaid",
    escrow_contract_id: null,
    status: "in_progress",
    client_rating: null,
    client_review: null,
    pro_rating: null,
    pro_review: null,
    listing: { title: "Repaint 3-bed flat", project_type: "painting" },
    pro_profile: {
      id: "pp1",
      user_id: PRO,
      display_name: "Ade Paints",
      business_name: "Ade Paints Ltd",
      slug: "ade",
      profile_image_url: null,
      verification_status: "verified",
    },
    ...over,
  };
}

const ms = (over: Record<string, unknown> = {}) => ({
  id: "m1",
  order_id: "ord-1",
  title: "Prime walls",
  sort_order: 1,
  amount: 300000,
  status: "in_progress",
  escrow_milestone_id: "em1",
  expected_date: null,
  ...over,
});

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/marketplace/orders/ord-1"]}>
      <Routes>
        <Route path="/marketplace/orders/:id" element={<OrderDetail />} />
        <Route path="/marketplace" element={<p>Marketplace home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.current = { user: { id: CLIENT } };
  mk.fetchOrder.mockResolvedValue(order());
  mk.fetchMilestones.mockResolvedValue([ms()]);
  escrow.fetchOrderPayments.mockResolvedValue([]);
});

describe("Marketplace order, as the client and the professional use it", () => {
  it("a signed-out visitor is asked to sign in and nothing is read", () => {
    auth.current = { user: null };
    renderPage();
    expect(screen.getByText("Sign in to see this order.")).toBeTruthy();
    expect(mk.fetchOrder).not.toHaveBeenCalled();
  });

  it("two fast taps on Approve & pay release the money once", async () => {
    mk.fetchOrder.mockResolvedValue(order({ escrow_contract_id: "ec1" }));
    const release = deferred();
    escrow.approveAndReleaseMilestone.mockReturnValue(release.promise);
    renderPage();
    const pay = await screen.findByRole("button", { name: "Approve & pay" });
    fireEvent.click(pay);
    fireEvent.click(pay);
    expect(escrow.approveAndReleaseMilestone).toHaveBeenCalledTimes(1);
    expect(escrow.approveAndReleaseMilestone.mock.calls[0][1].id).toBe("m1");
    release.resolve();
    await waitFor(() => expect(mk.fetchOrder).toHaveBeenCalledTimes(2));
    // The old dead "Report a Problem" button is gone; the dispute panel owns it.
    expect(
      screen.queryAllByRole("button", { name: /report a problem/i }).length,
    ).toBeLessThanOrEqual(1);
  });

  it("a refused release is named and Approve & pay comes back", async () => {
    mk.fetchOrder.mockResolvedValue(order({ escrow_contract_id: "ec1" }));
    escrow.approveAndReleaseMilestone.mockRejectedValue(
      new Error("Escrow stage already released."),
    );
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Approve & pay" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Escrow stage already released.",
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Approve & pay",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
  });

  it("an unfunded approval that fails says so instead of doing nothing; a saved one says no money moved", async () => {
    mk.approveMilestone.mockRejectedValueOnce(new Error("rls"));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "The approval was not saved. Please try again.",
    );
    mk.approveMilestone.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(
      await screen.findByText(
        "Approved. This order is not funded through escrow, so no payment was released.",
      ),
    ).toBeTruthy();
    expect(mk.approveMilestone).toHaveBeenCalledWith("m1");
  });

  it("two fast taps on Fund with escrow start one checkout; a split that does not match the price is explained", async () => {
    const fund = deferred<{ contractId: string }>();
    escrow.fundOrderWithEscrow.mockReturnValue(fund.promise);
    renderPage();
    const btn = await screen.findByRole("button", { name: "Fund with escrow" });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(escrow.fundOrderWithEscrow).toHaveBeenCalledTimes(1);
    fund.reject(
      new Error(
        "Milestone amounts add up to 250000.00, but the agreed price is 300000.00. They must match before escrow can be funded.",
      ),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "add up to 250000.00, but the agreed price is 300000.00",
    );
    expect(escrow.startEscrowCheckout).not.toHaveBeenCalled();
  });

  it("the professional's milestone amount must be a real amount above 0; a failed save is named", async () => {
    auth.current = { user: { id: PRO } };
    mk.fetchOrder.mockResolvedValue(order({ status: "pending_start" }));
    mk.fetchMilestones.mockResolvedValue([]);
    renderPage();
    expect(
      await screen.findByRole("button", { name: "Start work" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /add milestone/i }));
    fireEvent.change(screen.getByLabelText("Milestone title"), {
      target: { value: "Prime walls" },
    });
    fireEvent.change(screen.getByLabelText("Milestone amount"), {
      target: { value: "-5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Enter the milestone amount as a number above 0, or leave it blank.",
    );
    expect(mk.createMilestone).not.toHaveBeenCalled();

    mk.createMilestone.mockRejectedValueOnce(new Error("rls"));
    fireEvent.change(screen.getByLabelText("Milestone amount"), {
      target: { value: "120000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(
      await screen.findByText("The milestone was not added. Please try again."),
    ).toBeTruthy();
    expect(mk.createMilestone).toHaveBeenCalledWith({
      order_id: "ord-1",
      title: "Prime walls",
      sort_order: 1,
      amount: 120000,
    });

    mk.createMilestone.mockResolvedValueOnce({});
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(screen.queryByLabelText("Milestone title")).toBeNull(),
    );
  });

  it("a professional's failed milestone start is named", async () => {
    auth.current = { user: { id: PRO } };
    mk.fetchMilestones.mockResolvedValue([ms({ status: "pending" })]);
    mk.updateMilestone.mockRejectedValue(new Error("rls"));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Start" }));
    expect(
      await screen.findByText(
        "That milestone could not be updated. Please try again.",
      ),
    ).toBeTruthy();
    expect(mk.updateMilestone).toHaveBeenCalledWith("m1", {
      status: "in_progress",
    });
  });

  it("on a completed order the professional can review the client; a failed save is named", async () => {
    auth.current = { user: { id: PRO } };
    mk.fetchOrder.mockResolvedValue(
      order({
        status: "completed",
        client_rating: 5,
        client_review: "Great job",
      }),
    );
    mk.fetchMilestones.mockResolvedValue([ms({ status: "approved" })]);
    mk.submitOrderReview.mockRejectedValueOnce(new Error("rls"));
    renderPage();
    expect(await screen.findByText("Great job")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Leave a review for the client" }),
    );
    expect(screen.getByText("Review the Client")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.change(screen.getByLabelText("Review comment"), {
      target: { value: "Paid on time" },
    });
    fireEvent.click(screen.getByRole("button", { name: /submit review/i }));
    expect(
      await screen.findByText("Your review was not saved. Please try again."),
    ).toBeTruthy();
    expect(mk.submitOrderReview).toHaveBeenCalledWith(
      "ord-1",
      "pro",
      4,
      "Paid on time",
    );
  });

  it("someone who is neither the client nor the professional (an admin, say) can view the order but is offered no actions", async () => {
    auth.current = { user: { id: "admin-9" } };
    mk.fetchOrder.mockResolvedValue(order({ status: "pending_start" }));
    mk.fetchMilestones.mockResolvedValue([ms({ status: "pending" })]);
    renderPage();
    expect(
      await screen.findByText(
        "You can view this order, but only the client and the professional on it can change it.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Prime walls")).toBeTruthy();
    for (const name of [
      "Start work",
      "Start",
      "Add milestone",
      "Approve",
      "Fund with escrow",
    ])
      expect(screen.queryByRole("button", { name })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /report a problem/i }),
    ).toBeNull();
  });

  it("the professional is recognised by their own account, not by not being the client", async () => {
    auth.current = { user: { id: PRO } };
    mk.fetchOrder.mockResolvedValue(order({ status: "pending_start" }));
    renderPage();
    expect(
      await screen.findByRole("button", { name: "Start work" }),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        "You can view this order, but only the client and the professional on it can change it.",
      ),
    ).toBeNull();
  });

  it("an order that cannot be read is explained with Try again instead of a silent bounce to the marketplace", async () => {
    mk.fetchOrder.mockRejectedValueOnce(new Error("network"));
    renderPage();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "This order could not be opened.",
    );
    expect(screen.queryByText("Marketplace home")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Approve" })).toBeTruthy();
    expect(mk.fetchOrder).toHaveBeenCalledTimes(2);
  });
});
