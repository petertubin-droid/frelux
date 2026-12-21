/**
 * Client statement admin: one client's invoices and payments across their
 * projects, in one currency, with a balance an admin can add up by hand.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  projects: [] as Row[],
  invoices: [] as Row[],
  payments: [] as Row[],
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
            : { data: state.payments, error: null },
      }),
    }),
  },
}));

import AdminClientStatement from "@/pages/admin/AdminClientStatement";

const PROJECTS = [
  { id: "p1", name: "Lekki duplex", client_name: "Adaeze", currency: "NGN" },
  // Typed with a trailing space on the project form.
  { id: "p2", name: "Ikoyi fence", client_name: "Adaeze ", currency: "NGN" },
  { id: "p3", name: "Ajah terrace", client_name: "Rashid", currency: "NGN" },
  { id: "p4", name: "Houston annex", client_name: "Adaeze", currency: "USD" },
];
const INVOICES = [
  {
    id: "i1",
    number: "INV-1",
    project_id: "p1",
    issued_at: "2026-10-01",
    currency: "NGN",
    total: 100000,
    status: "sent",
  },
  {
    id: "i2",
    number: "INV-2",
    project_id: "p2",
    issued_at: "2026-10-10",
    currency: "NGN",
    total: 50000,
    status: "sent",
  },
  {
    id: "i3",
    number: "INV-3",
    project_id: "p3",
    issued_at: "2026-10-03",
    currency: "NGN",
    total: 999999,
    status: "sent",
  },
  {
    id: "i4",
    number: "INV-4",
    project_id: "p4",
    issued_at: "2026-10-04",
    currency: "USD",
    total: 2000,
    status: "sent",
  },
];
const PAYMENTS = [
  {
    id: "y1",
    project_id: "p1",
    invoice_id: "i1",
    amount: 60000,
    currency: "NGN",
    paid_at: "2026-10-05",
  },
  {
    id: "y2",
    project_id: "p3",
    invoice_id: "i3",
    amount: 999999,
    currency: "NGN",
    paid_at: "2026-10-06",
  },
];

const figure = (label: string) =>
  screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

beforeEach(() => {
  state.projects = PROJECTS;
  state.invoices = INVOICES;
  state.payments = PAYMENTS;
  state.invoiceError = null;
});

describe("AdminClientStatement", () => {
  it("adds up one client's projects, including a name typed with a space", async () => {
    render(<AdminClientStatement />);
    await screen.findAllByText("Ikoyi fence");
    // 100,000 + 50,000 billed, 60,000 received: 90,000 owed. Rashid's
    // invoice and payment on his own job are not hers.
    expect(figure("Billed")).toMatch(/150,000/);
    expect(figure("Received")).toMatch(/60,000/);
    expect(figure("Closing balance")).toMatch(/90,000/);
    expect(screen.queryByText("Ajah terrace")).toBeNull();
    expect(screen.queryByText("INV-3")).toBeNull();
  });

  it("switching client shows only theirs", async () => {
    render(<AdminClientStatement />);
    await screen.findAllByText("Ikoyi fence");
    fireEvent.change(screen.getByLabelText("Client"), {
      target: { value: "Rashid" },
    });
    expect(await screen.findAllByText("Ajah terrace")).not.toHaveLength(0);
    expect(screen.queryByText("Lekki duplex")).toBeNull();
    expect(figure("Closing balance")).toMatch(/0\.00/);
  });

  it("a second currency is a separate statement, never added in", async () => {
    render(<AdminClientStatement />);
    await screen.findAllByText("Ikoyi fence");
    fireEvent.change(screen.getByLabelText("Currency"), {
      target: { value: "USD" },
    });
    await waitFor(() => expect(figure("Billed")).toMatch(/2,000/));
    expect(screen.getByText("Houston annex")).toBeInTheDocument();
    expect(screen.queryByText("Lekki duplex")).toBeNull();
  });

  it("an overpaid client reads as in credit", async () => {
    state.payments = [
      ...PAYMENTS,
      {
        id: "y3",
        project_id: "p2",
        invoice_id: "i2",
        amount: 100000,
        currency: "NGN",
        paid_at: "2026-10-12",
      },
    ];
    render(<AdminClientStatement />);
    await screen.findAllByText("Ikoyi fence");
    // 150,000 billed, 160,000 received.
    expect(screen.getByText(/The client is in credit by/)).toHaveTextContent(
      /10,000/,
    );
  });

  it("a failed read shows no figures at all", async () => {
    state.invoiceError = {
      message: "permission denied for table project_invoices",
    };
    render(<AdminClientStatement />);
    expect(
      await screen.findByText("The statement could not be read"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/a short balance reads as a client who paid/),
    ).toBeInTheDocument();
    // Payments were read but invoices were not: a balance of minus the
    // payments would be wrong, so no statement is drawn.
    expect(screen.queryByText("Closing balance")).toBeNull();
    expect(screen.queryByLabelText("Client")).toBeNull();
  });

  it("a failed refresh hides the figures it can no longer vouch for", async () => {
    render(<AdminClientStatement />);
    await screen.findAllByText("Ikoyi fence");
    state.invoiceError = { message: "network error" };
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    expect(
      await screen.findByText("The statement could not be read"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Closing balance")).toBeNull();
  });

  it("no named clients says how to get one", async () => {
    state.projects = [
      { id: "p9", name: "Shell", client_name: "  ", currency: "NGN" },
    ];
    render(<AdminClientStatement />);
    expect(await screen.findByText("No named clients yet")).toBeInTheDocument();
  });
});
