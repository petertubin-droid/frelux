/**
 * Business ledger admin: the contractor's whole book, with figures an admin
 * can add up by hand. Due dates sit far in the past or future so the test does
 * not depend on today's date.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  projects: [] as Row[],
  invoices: [] as Row[],
  payments: [] as Row[],
  expenses: [] as Row[],
  invoiceError: null as null | { message: string },
}));

vi.mock("@/lib/contractor", () => ({
  fetchContractorProjects: vi.fn(async () => state.projects),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        in: async () =>
          table === "project_invoices"
            ? { data: state.invoices, error: state.invoiceError }
            : table === "project_payments"
              ? { data: state.payments, error: null }
              : { data: state.expenses, error: null },
      }),
    }),
  },
}));

import AdminBusinessLedger from "@/pages/admin/AdminBusinessLedger";

const LEKKI = {
  id: "p1",
  name: "Lekki duplex",
  client_name: "Adaeze",
  currency: "NGN",
};
const invoice = (over: Row) => ({
  issued_at: "2019-12-01",
  due_at: "2099-01-01",
  currency: "NGN",
  status: "sent",
  ...over,
});
// ₦100,000 overdue + ₦50,000 not yet due = ₦150,000 billed. The draft is not a bill.
const BASE_INVOICES = [
  invoice({
    id: "i1",
    project_id: "p1",
    number: "INV-1",
    total: 100000,
    due_at: "2020-01-01",
  }),
  invoice({ id: "i2", project_id: "p1", number: "INV-2", total: 50000 }),
  invoice({
    id: "i3",
    project_id: "p1",
    number: "INV-3",
    total: 999999,
    status: "draft",
  }),
];
// ₦30,000 against INV-1 leaves ₦70,000 overdue and ₦120,000 outstanding.
const BASE_PAYMENTS = [
  {
    id: "y1",
    project_id: "p1",
    invoice_id: "i1",
    amount: 30000,
    currency: "NGN",
    paid_at: "2020-02-01",
  },
];
// Margin = 150,000 − 20,000 spend = 130,000.
const BASE_EXPENSES = [
  { project_id: "p1", amount: 20000, currency: "NGN", receipt_path: "r.jpg" },
];

function figure(label: string): string {
  const term = screen.getAllByText(label, { selector: "dt" })[0];
  return term.nextElementSibling?.textContent ?? "";
}

describe("AdminBusinessLedger behaviour", () => {
  beforeEach(() => {
    state.projects = [LEKKI];
    state.invoices = [...BASE_INVOICES];
    state.payments = [...BASE_PAYMENTS];
    state.expenses = [...BASE_EXPENSES];
    state.invoiceError = null;
  });

  it("adds up billed, collected, outstanding, overdue and margin by hand", async () => {
    render(<AdminBusinessLedger />);
    await screen.findByText(/NGN across 1 project/);
    expect(figure("Billed")).toBe("NGN 150,000.00");
    expect(figure("Collected")).toBe("NGN 30,000.00");
    expect(figure("Outstanding")).toBe("NGN 120,000.00");
    expect(figure("Overdue")).toBe("NGN 70,000.00");
    expect(figure("Margin")).toBe("NGN 130,000.00");
    expect(figure("Collected share")).toBe("20%");
    expect(screen.queryByText(/999,999/)).not.toBeInTheDocument();
    expect(screen.getByText("2 open invoices")).toBeInTheDocument();
  });

  it("says which records were left out when one is in another currency", async () => {
    state.invoices = [
      ...BASE_INVOICES,
      invoice({
        id: "i4",
        project_id: "p1",
        number: "INV-4",
        total: 2000,
        currency: "USD",
      }),
    ];
    render(<AdminBusinessLedger />);
    await screen.findByText(/NGN across 1 project/);
    expect(figure("Billed")).toBe("NGN 150,000.00");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/left out of the totals/i);
    expect(alert).toHaveTextContent("Lekki duplex: 1 record in USD");
  });

  it("raises no left-out notice when every record matches its project", async () => {
    render(<AdminBusinessLedger />);
    await screen.findByText(/NGN across 1 project/);
    expect(
      screen.queryByText(/left out of the totals/i),
    ).not.toBeInTheDocument();
  });

  it("keeps each currency on its own card and converts nothing", async () => {
    state.projects = [
      LEKKI,
      { id: "p2", name: "Dubai villa", client_name: null, currency: "AED" },
    ];
    state.invoices = [
      ...BASE_INVOICES,
      invoice({
        id: "i5",
        project_id: "p2",
        number: "D-1",
        total: 8000,
        currency: "AED",
      }),
    ];
    render(<AdminBusinessLedger />);
    expect(await screen.findByText(/AED across 1 project/)).toBeInTheDocument();
    expect(screen.getByText(/NGN across 1 project/)).toBeInTheDocument();
    expect(screen.getByText(/nothing has been converted/i)).toBeInTheDocument();
    expect(screen.getByText("Not named")).toBeInTheDocument();
    expect(
      screen.queryByText(/left out of the totals/i),
    ).not.toBeInTheDocument();
  });

  it("shows no figures when invoices cannot be read", async () => {
    state.invoiceError = { message: "permission denied" };
    render(<AdminBusinessLedger />);
    expect(
      await screen.findByText("The ledger could not be read"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/across 1 project/)).not.toBeInTheDocument();
    expect(screen.queryByText("By project")).not.toBeInTheDocument();
    expect(screen.queryByText("No projects yet")).not.toBeInTheDocument();
  });

  it("clears the old book when a refresh fails", async () => {
    render(<AdminBusinessLedger />);
    await screen.findByText(/NGN across 1 project/);
    state.invoiceError = { message: "network down" };
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    expect(
      await screen.findByText("The ledger could not be read"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByText(/NGN across 1 project/),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("NGN 150,000.00")).not.toBeInTheDocument();
  });

  it("invites the first invoice when there are no projects", async () => {
    state.projects = [];
    render(<AdminBusinessLedger />);
    expect(await screen.findByText("No projects yet")).toBeInTheDocument();
    expect(screen.queryByText("By project")).not.toBeInTheDocument();
  });
});
