/**
 * Behavioural tests for Escrow (/escrow): a buyer reviews their live escrow
 * contracts, pays in, releases stages and refunds held money, and explores the
 * milestone simulation. The escrow server calls are mocked; the money maths
 * and status wording are the real helpers. Each test checks what the buyer
 * sees and which money movements are requested.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = {
  fetchMyEscrowContracts: vi.fn(),
  fetchMilestones: vi.fn(),
  startEscrowCheckout: vi.fn(),
  releaseEscrowMilestone: vi.fn(),
  refundEscrow: vi.fn(),
};
const confirmFn = vi.fn();
const assign = vi.fn();

vi.mock("@/lib/payments/escrow-client", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/lib/payments/escrow-client");
  return {
    ...actual,
    fetchMyEscrowContracts: (...a: unknown[]) => api.fetchMyEscrowContracts(...a),
    fetchMilestones: (...a: unknown[]) => api.fetchMilestones(...a),
    startEscrowCheckout: (...a: unknown[]) => api.startEscrowCheckout(...a),
    releaseEscrowMilestone: (...a: unknown[]) => api.releaseEscrowMilestone(...a),
    refundEscrow: (...a: unknown[]) => api.refundEscrow(...a),
  };
});
vi.mock("@/components/escrow/NewEscrowContractForm", () => ({
  default: () => <div>new contract form</div>,
}));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

import DiasporaEscrow from "@/pages/DiasporaEscrow";

const contract = (extra = {}) => ({
  id: "k1",
  reference_code: "ESC-777",
  title: "Lekki duplex shell",
  currency: "NGN",
  total_minor: 1_000_000_00,
  held_minor: 1_000_000_00,
  released_minor: 400_000_00,
  refunded_minor: 0,
  fee_minor: 10_000_00,
  fee_basis_points: 250,
  status: "partially_released",
  seller_name: "Bola Builders",
  created_date: "2026-12-01",
  ...extra,
});
const stage = (id: string, label: string, state: string, amount: number) => ({
  id,
  contract_id: "k1",
  label,
  position: 1,
  amount_minor: amount,
  state,
  released_at: null,
});
const stages = [
  stage("m1", "Foundation", "released", 400_000_00),
  stage("m2", "Roofing", "pending", 600_000_00),
];

function open() {
  render(
    <MemoryRouter>
      <DiasporaEscrow />
    </MemoryRouter>,
  );
}
const live = async () => (await screen.findByText("Lekki duplex shell")).closest("article")! as HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("confirm", confirmFn);
  confirmFn.mockReturnValue(true);
  Object.defineProperty(window, "location", {
    value: { ...window.location, assign },
    configurable: true,
    writable: true,
  });
  api.fetchMyEscrowContracts.mockResolvedValue([contract()]);
  api.fetchMilestones.mockResolvedValue(stages);
});

describe("Escrow: live contracts", () => {
  it("offers to start a contract when the buyer has none", async () => {
    api.fetchMyEscrowContracts.mockResolvedValue([]);
    open();
    expect(screen.getByText("Checking your escrow contracts...")).toBeInTheDocument();
    expect(await screen.findByText("new contract form")).toBeInTheDocument();
    expect(screen.queryByText("Your live escrow contracts")).not.toBeInTheDocument();
  });

  it("says when contracts cannot be loaded and still offers a new one", async () => {
    api.fetchMyEscrowContracts.mockRejectedValue(new Error("Could not load your escrow contracts."));
    open();
    expect(await screen.findByText("Your escrow contracts could not be loaded.")).toBeInTheDocument();
    expect(screen.getByText("new contract form")).toBeInTheDocument();
  });

  it("shows each contract's figures, status and stages", async () => {
    open();
    const card = await live();
    expect(within(card).getByText("Bola Builders - ref ESC-777")).toBeInTheDocument();
    expect(within(card).getByText("Partly released")).toBeInTheDocument();
    expect(within(card).getByText("₦1,000,000.00")).toBeInTheDocument(); // contract
    expect(within(card).getAllByText("₦600,000.00").length).toBeGreaterThan(0); // held
    expect(within(card).getByText("₦390,000.00")).toBeInTheDocument(); // seller net of fee
    expect(within(card).getByText("2.5%")).toBeInTheDocument();
    expect(within(card).getByText("Foundation")).toBeInTheDocument();
    expect(within(card).getByText(/₦600,000\.00 - pending/)).toBeInTheDocument();
    expect(api.fetchMilestones).toHaveBeenCalledWith("k1");
  });

  it("sends an unpaid contract to checkout and hides releases until it is paid", async () => {
    api.fetchMyEscrowContracts.mockResolvedValue([
      contract({ status: "pending_payment", held_minor: 0, released_minor: 0 }),
    ]);
    api.startEscrowCheckout.mockResolvedValue("https://checkout.test/pay/abc");
    open();
    const card = await live();
    expect(within(card).queryByRole("button", { name: /^release$/i })).not.toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /refund/i })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: /pay into escrow/i }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.test/pay/abc"));
    expect(api.startEscrowCheckout).toHaveBeenCalledWith("k1");
  });

  it("explains when checkout cannot start and lets the buyer try again", async () => {
    api.fetchMyEscrowContracts.mockResolvedValue([contract({ status: "pending_payment", held_minor: 0, released_minor: 0 })]);
    api.startEscrowCheckout.mockRejectedValue(new Error("Payment provider unavailable"));
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /pay into escrow/i }));
    expect(await screen.findByText("Payment provider unavailable")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /pay into escrow/i })).toBeEnabled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("asks before releasing a stage, then confirms the payout", async () => {
    api.releaseEscrowMilestone.mockResolvedValue({ seller_payout_minor: 585_000_00 });
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /^release$/i }));
    expect(confirmFn).toHaveBeenCalledWith(expect.stringMatching(/Roofing.*Bola Builders/));
    await waitFor(() => expect(api.releaseEscrowMilestone).toHaveBeenCalledWith("k1", "m2"));
    // The confirmation stays on screen after the contracts reload.
    expect(await screen.findByText("Released ₦585,000.00 to Bola Builders.")).toBeInTheDocument();
    await waitFor(() => expect(api.fetchMyEscrowContracts).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Released ₦585,000.00 to Bola Builders.")).toBeInTheDocument();
  });

  it("does not release when the buyer cancels", async () => {
    confirmFn.mockReturnValue(false);
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /^release$/i }));
    expect(api.releaseEscrowMilestone).not.toHaveBeenCalled();
  });

  it("shows why a release failed", async () => {
    api.releaseEscrowMilestone.mockRejectedValue(new Error("Stage already released"));
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /^release$/i }));
    expect(await screen.findByText("Stage already released")).toBeInTheDocument();
  });

  it("asks before refunding held money, then confirms the refund", async () => {
    api.refundEscrow.mockResolvedValue({ refunded_minor: 600_000_00 });
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /refund held funds/i }));
    expect(confirmFn).toHaveBeenCalledWith(expect.stringMatching(/₦600,000\.00/));
    await waitFor(() => expect(api.refundEscrow).toHaveBeenCalledWith("k1"));
    expect(await screen.findByText("Refund started for ₦600,000.00.")).toBeInTheDocument();
    await waitFor(() => expect(api.fetchMyEscrowContracts).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Refund started for ₦600,000.00.")).toBeInTheDocument();
  });

  it("does not refund when the buyer cancels", async () => {
    confirmFn.mockReturnValue(false);
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /refund held funds/i }));
    expect(api.refundEscrow).not.toHaveBeenCalled();
  });

  it("locks the contract's other money actions while one is in progress", async () => {
    let finish!: (v: unknown) => void;
    api.releaseEscrowMilestone.mockReturnValue(new Promise((r) => (finish = r)));
    open();
    const card = await live();
    fireEvent.click(within(card).getByRole("button", { name: /^release$/i }));
    expect(await within(card).findByRole("button", { name: /releasing/i })).toBeDisabled();
    expect(within(card).getByRole("button", { name: /refund held funds/i })).toBeDisabled();
    finish({ seller_payout_minor: 1 });
    await waitFor(() => expect(api.fetchMyEscrowContracts).toHaveBeenCalledTimes(2));
  });

  it("does not send buyers to the payment provider's merchant dashboard", async () => {
    open();
    const card = await live();
    expect(within(card).queryByRole("link", { name: /provider ledger/i })).not.toBeInTheDocument();
    expect(card.querySelector('a[href*="dashboard.paystack.com"]')).toBeNull();
  });

  it("offers no releases or refunds on a disputed contract", async () => {
    api.fetchMyEscrowContracts.mockResolvedValue([contract({ status: "disputed" })]);
    open();
    const card = await live();
    expect(within(card).getByText("In dispute")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /^release$/i })).not.toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /refund held funds/i })).not.toBeInTheDocument();
  });

  it("offers no release on a refunded contract", async () => {
    api.fetchMyEscrowContracts.mockResolvedValue([
      contract({ status: "refunded", refunded_minor: 600_000_00 }),
    ]);
    open();
    const card = await live();
    expect(within(card).queryByRole("button", { name: /^release$/i })).not.toBeInTheDocument();
  });
});

describe("Escrow: milestone simulation", () => {
  beforeEach(() => api.fetchMyEscrowContracts.mockResolvedValue([]));

  it("releases the stage awaiting approval and updates the totals", async () => {
    open();
    await screen.findByText("new contract form");
    expect(screen.getByRole("heading", { level: 3, name: "Ground Floor Columns, Decking & Beam Framework" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /clear milestone & release payout/i }));
    expect(screen.getByText(/Simulated clearance: Milestone MS-02 marked released/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /funds released/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /financial audit/i }));
    expect(screen.getByText("2 of 3 Released")).toBeInTheDocument();
  });

  it("keeps a funded stage locked", async () => {
    open();
    await screen.findByText("new contract form");
    fireEvent.click(screen.getByRole("button", { name: /First Floor Superstructure/ }));
    expect(screen.getByRole("button", { name: /locked in custody/i })).toBeDisabled();
    expect(screen.getByText(/Forensic imagery will be uploaded/)).toBeInTheDocument();
  });

  it("shows every site photo on the imagery tab", async () => {
    open();
    await screen.findByText("new contract form");
    fireEvent.click(screen.getByRole("button", { name: /forensic site imagery/i }));
    expect(screen.getByText("All Milestone Forensic Site Photos")).toBeInTheDocument();
    expect(screen.getAllByRole("img").length).toBeGreaterThanOrEqual(3);
  });
});
