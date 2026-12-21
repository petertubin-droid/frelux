import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S6: the Warranty Certificate page as a signed-in member
// uses it. Only auth and the estimation queries (Supabase) are mocked; the
// warranty engine (hashing, replay, expiry) is real.

type Res = { data: unknown; error: { message: string; code?: string } | null };
const db = vi.hoisted(() => ({
  estimates: { data: [], error: null } as Res,
  items: { data: [], error: null } as Res,
  rules: { data: [], error: null } as Res,
  records: { data: [], error: null } as Res,
  create: { data: {}, error: null } as Res,
}));
const auth = vi.hoisted(() => ({ user: { id: "u-1" } as null | { id: string } }));
const calls = vi.hoisted(() => ({
  create: vi.fn(),
  estimates: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/estimation/warranty-certificate-document", () => ({
  openWarrantyCertificatePrint: vi.fn(),
}));
vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimates: (id: string) => {
    calls.estimates(id);
    return Promise.resolve(db.estimates);
  },
  fetchEstimateItems: () => Promise.resolve(db.items),
  fetchCalcRules: () => Promise.resolve(db.rules),
  fetchWarrantyRecords: () => Promise.resolve(db.records),
  createWarrantyRecord: (row: unknown) => {
    calls.create(row);
    return Promise.resolve(db.create);
  },
}));

import WarrantyCertificate from "@/pages/WarrantyCertificate";

const estimate = (over: Record<string, unknown> = {}) => ({
  id: "est-1",
  estimate_ref: "EST-001",
  user_id: "u-1",
  calculator_type: "blocks",
  inputs: { wall_m2: 40 },
  calculated_quantities: { blocks: 400 },
  total_material_cost: 180000,
  currency: "NGN",
  status: "completed",
  created_at: "2026-06-15T10:00:00.000Z",
  ...over,
});
const item = (id: string, name: string, qty: number, price: number, total: number) => ({
  id,
  estimate_id: "est-1",
  item_name: name,
  quantity_required: qty,
  unit: "bag",
  unit_price: price,
  total_price: total,
});
const twelveMonths = {
  data: [
    {
      id: "r1",
      rule_key: "warranty_months",
      calculator_type: "warranty",
      rule_value: { value: 12 },
      is_active: true,
    },
  ],
  error: null,
};

function openPage() {
  return render(
    <MemoryRouter>
      <WarrantyCertificate />
    </MemoryRouter>,
  );
}
async function issueFor(id = "est-1") {
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: id } });
  fireEvent.click(screen.getByRole("button", { name: /Issue warranty certificate/ }));
}

beforeEach(() => {
  auth.user = { id: "u-1" };
  calls.create.mockClear();
  calls.estimates.mockClear();
  db.estimates = {
    data: [estimate(), estimate({ id: "est-2", estimate_ref: "EST-002", status: "draft" })],
    error: null,
  };
  db.items = {
    data: [
      // 10 × 13,000 = 130,000 and 2 × 25,000 = 50,000: both replay exactly
      item("i-1", "Cement 50 kg", 10, 13000, 130000),
      item("i-2", "Sharp sand", 2, 25000, 50000),
    ],
    error: null,
  };
  db.rules = twelveMonths;
  db.records = { data: [], error: null };
  db.create = { data: {}, error: null };
});

describe("Warranty Certificate page (site-wide batch S6)", () => {
  it("signed out: asks to sign in and reads nothing", async () => {
    auth.user = null;
    openPage();
    expect(await screen.findByText(/Sign in to issue warranty certificates/)).toBeInTheDocument();
    expect(calls.estimates).not.toHaveBeenCalled();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("lists only completed estimates and needs one picked before issuing", async () => {
    openPage();
    const select = await screen.findByRole("combobox");
    expect(within(select).getByRole("option", { name: /EST-001/ })).toBeInTheDocument();
    expect(within(select).queryByRole("option", { name: /EST-002/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Issue warranty certificate/ })).toBeDisabled();
  });

  it("no completed estimates: says how to get one", async () => {
    db.estimates = { data: [estimate({ status: "draft" })], error: null };
    openPage();
    expect(await screen.findByText(/no completed estimates yet/)).toBeInTheDocument();
  });

  it("issues: lines replay exactly, 12 months from the 15 Jun 2026 quote, and saves what it shows", async () => {
    openPage();
    await issueFor();
    expect(await screen.findByText("Active")).toBeInTheDocument();
    expect(screen.getAllByText("Replays exactly")).toHaveLength(2);
    // replayed and stored totals both 130000
    expect(screen.getAllByText("130000")).toHaveLength(2);
    expect(screen.getByText("12 months")).toBeInTheDocument();
    await waitFor(() => expect(calls.create).toHaveBeenCalledTimes(1));
    const row = calls.create.mock.calls[0][0];
    expect(row).toMatchObject({
      user_id: "u-1",
      estimate_id: "est-1",
      currency: "NGN",
      warranty_months: 12,
      expires_at: "2027-06-15T00:00:00.000Z",
      status: "active",
      dispute_flags: [],
    });
    expect(row.certificate_ref).toMatch(/^FRELUX-WAR-EST-001-/);
    expect(screen.getByText(row.certificate_ref)).toBeInTheDocument();
  });

  it("a stored total that does not replay is flagged as disputed, never repaired", async () => {
    db.items = { data: [item("i-1", "Cement 50 kg", 10, 13000, 131000)], error: null };
    openPage();
    await issueFor();
    expect(await screen.findByText("Disputed: review flagged lines")).toBeInTheDocument();
    expect(screen.getByText(/131000 does not match the replayed math 10 × 13000 = 130000/)).toBeInTheDocument();
    await waitFor(() => expect(calls.create).toHaveBeenCalled());
    expect(calls.create.mock.calls[0][0].status).toBe("disputed");
  });

  it("a failed rules read blocks issuing instead of freezing a certificate with no expiry", async () => {
    db.rules = { data: [], error: { message: "timeout" } };
    openPage();
    expect(await screen.findByText(/warranty rules could not be loaded/)).toBeInTheDocument();
    fireEvent.change(await screen.findByRole("combobox"), { target: { value: "est-1" } });
    expect(screen.getByRole("button", { name: /Issue warranty certificate/ })).toBeDisabled();
    expect(calls.create).not.toHaveBeenCalled();
  });

  it("an estimate already certified is not issued twice", async () => {
    const first = openPage();
    await issueFor();
    await waitFor(() => expect(calls.create).toHaveBeenCalledTimes(1));
    const ref = calls.create.mock.calls[0][0].certificate_ref;
    first.unmount();
    db.records = {
      data: [
        {
          certificate_ref: ref,
          estimate_id: "est-1",
          issued_at: "2026-12-21T08:00:00.000Z",
          expires_at: "2027-06-15T00:00:00.000Z",
          status: "active",
          warranty_months: 12,
        },
      ],
      error: null,
    };
    openPage();
    await screen.findByText(ref);
    await issueFor();
    expect(await screen.findByText(/already has certificate/)).toBeInTheDocument();
    expect(calls.create).toHaveBeenCalledTimes(1);
  });

  it("a duplicate-key save error is explained in plain words", async () => {
    db.create = { data: null, error: { message: "duplicate key value violates unique constraint", code: "23505" } };
    openPage();
    await issueFor();
    expect(await screen.findByText(/already has a certificate, so no second one was issued/)).toBeInTheDocument();
    expect(screen.queryByText(/duplicate key/)).toBeNull();
  });

  it("issued list: no-rule certificates read No expiry; a past expiry reads expired", async () => {
    db.records = {
      data: [
        { certificate_ref: "FRELUX-WAR-A", estimate_id: "x", issued_at: "2026-03-01T00:00:00.000Z", expires_at: "2026-03-01T00:00:00.000Z", status: "active", warranty_months: 0 },
        { certificate_ref: "FRELUX-WAR-B", estimate_id: "y", issued_at: "2025-01-10T00:00:00.000Z", expires_at: "2025-07-10T00:00:00.000Z", status: "active", warranty_months: 6 },
      ],
      error: null,
    };
    openPage();
    const rowA = (await screen.findByText("FRELUX-WAR-A")).closest("tr")!;
    expect(within(rowA).getByText("No expiry")).toBeInTheDocument();
    expect(within(rowA).getByText("active")).toBeInTheDocument();
    const rowB = screen.getByText("FRELUX-WAR-B").closest("tr")!;
    expect(within(rowB).getByText("expired")).toBeInTheDocument();
  });
});
