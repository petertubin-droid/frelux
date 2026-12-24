/**
 * User management admin: subscriptions, the user editor and account state,
 * against a fake Supabase that records writes and can fail the way the real one
 * does (an error, a thrown request, or row-level security answering no rows).
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const DAY = 24 * 60 * 60 * 1000;

const db = vi.hoisted(() => ({
  profiles: [] as Record<string, unknown>[],
  profileError: null as null | { message: string },
  profileThrows: false,
  paid: [] as Record<string, unknown>[],
  paidError: null as null | { message: string },
  upserts: [] as Record<string, unknown>[],
  upsertRows: true,
  invokes: [] as Record<string, unknown>[],
  invokeResult: { data: { ok: true }, error: null } as {
    data: unknown;
    error: unknown;
  },
  hold: null as null | Promise<void>,
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    let upsert: Record<string, unknown> | null = null;
    const run = async () => {
      if (table === "user_paid_status") {
        if (upsert) {
          db.upserts.push(upsert);
          return db.upsertRows
            ? { data: [{ user_id: upsert.user_id }], error: null }
            : { data: [], error: null };
        }
        return db.paidError
          ? { data: null, error: db.paidError }
          : { data: db.paid, error: null };
      }
      if (table === "pro_profiles") return { data: null, error: null };
      if (db.profileThrows) throw new TypeError("Failed to fetch");
      return db.profileError
        ? { data: null, error: db.profileError, count: null }
        : { data: db.profiles, error: null, count: db.profiles.length };
    };
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "or", "order", "range"])
      c[m] = () => c;
    c.upsert = (row: Record<string, unknown>) => {
      upsert = row;
      return c;
    };
    c.maybeSingle = run;
    c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      run().then(ok, ko);
    return c;
  }
  return {
    supabase: {
      from: (table: string) => chain(table),
      functions: {
        invoke: async (_name: string, opts: { body: Record<string, unknown> }) => {
          db.invokes.push(opts.body);
          if (db.hold) await db.hold;
          return db.invokeResult;
        },
      },
    },
    getFunctionErrorMessage: async (e: { message?: string }) =>
      e?.message ?? "failed",
  };
});

import AdminUsers from "@/pages/admin/AdminUsers";

const user = (over: Record<string, unknown> = {}) => ({
  id: "u1",
  email: "ada@example.com",
  full_name: "Ada Obi",
  phone: "+2348000000000",
  country_code: "NG",
  location: "Lagos",
  account_type: "client",
  account_state: "active",
  role: "user",
  created_at: "2026-01-02T10:00:00Z",
  ...over,
});

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminUsers />
    </MemoryRouter>,
  );
}

async function rowOf(name: string) {
  const cell = await screen.findByText(name);
  return cell.closest("tr") as HTMLElement;
}

beforeEach(() => {
  db.profiles = [user()];
  db.profileError = null;
  db.profileThrows = false;
  db.paid = [];
  db.paidError = null;
  db.upserts = [];
  db.upsertRows = true;
  db.invokes = [];
  db.invokeResult = { data: { ok: true }, error: null };
  db.hold = null;
  vi.stubGlobal("confirm", vi.fn(() => true));
});

describe("AdminUsers subscriptions", () => {
  it("extends an active subscription from its current expiry, not from today", async () => {
    const until = new Date(Date.now() + 60 * DAY).toISOString();
    db.paid = [{ user_id: "u1", is_paid: true, plan: "pro", paid_until: until }];
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: /extend/i }));
    // Default term is 30 days.
    fireEvent.click(within(row).getByRole("button", { name: /^save/i }));
    await waitFor(() => expect(db.upserts).toHaveLength(1));
    const written = Date.parse(String(db.upserts[0].paid_until));
    const days = (written - Date.now()) / DAY;
    expect(days).toBeGreaterThan(89);
    expect(days).toBeLessThan(91);
  });

  it("refuses to turn a lifetime subscription into a fixed term", async () => {
    db.paid = [{ user_id: "u1", is_paid: true, plan: "premium", paid_until: null }];
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: /extend/i }));
    fireEvent.click(within(row).getByRole("button", { name: /^save/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/lifetime/i);
    expect(db.upserts).toEqual([]);
  });

  it("says a grant was not saved when row-level security refuses it", async () => {
    db.upsertRows = false;
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: /grant/i }));
    fireEvent.click(within(row).getByRole("button", { name: /^save/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not saved/i);
  });

  it("does not show everyone as Free when subscriptions could not be read", async () => {
    db.paidError = { message: "permission denied for table user_paid_status" };
    renderPage();
    const row = await rowOf("Ada Obi");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /subscriptions could not be read/i,
    );
    expect(within(row).queryByText("Free")).not.toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /grant/i })).toBeDisabled();
  });

  it("names the subscription and account buttons by person", async () => {
    db.paid = [{ user_id: "u1", is_paid: true, plan: "pro", paid_until: null }];
    renderPage();
    const row = await rowOf("Ada Obi");
    expect(
      within(row).getByRole("button", { name: "Revoke subscription: Ada Obi" }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("button", { name: "Extend subscription: Ada Obi" }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("button", { name: "Edit Ada Obi" }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("button", { name: "Delete Ada Obi" }),
    ).toBeInTheDocument();
  });
});

describe("AdminUsers editor and account state", () => {
  it("shows a failed save inside the editor, which stays open", async () => {
    db.invokeResult = { data: { error: "Phone number already in use" }, error: null };
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: "Edit Ada Obi" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /already in use/,
    );
  });

  it("refuses a NIN that is not 11 digits before calling the server", async () => {
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: "Edit Ada Obi" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByPlaceholderText(/11-digit NIN/), {
      target: { value: "12345" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/11 digits/);
    expect(db.invokes).toEqual([]);
  });

  it("refuses years of experience that are not a whole number", async () => {
    db.profiles = [user({ account_type: "pro_worker" })];
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: "Edit Ada Obi" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/years of experience/i), {
      target: { value: "abc" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /years of experience/i,
    );
    expect(db.invokes).toEqual([]);
  });

  it("does not tell the admin the email can be changed while the box is locked", async () => {
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: "Edit Ada Obi" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByDisplayValue("ada@example.com")).toBeDisabled();
    expect(
      within(dialog).queryByText(/changing the email updates/i),
    ).not.toBeInTheDocument();
  });

  it("sends one invite when Send invite is pressed twice quickly", async () => {
    let release!: () => void;
    db.hold = new Promise<void>((r) => (release = r));
    renderPage();
    await rowOf("Ada Obi");
    fireEvent.click(screen.getByRole("button", { name: /invite user/i }));
    const dialog = await screen.findByRole("dialog");
    const form = dialog.querySelector("form") as HTMLFormElement;
    fireEvent.submit(form);
    fireEvent.submit(form);
    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(db.invokes.filter((b) => b.action === "invite")).toHaveLength(1);
  });

  it("shows a failed suspension inside its dialog and keeps the reason", async () => {
    db.invokeResult = { data: { error: "Cannot suspend: open escrow" }, error: null };
    renderPage();
    const row = await rowOf("Ada Obi");
    fireEvent.click(within(row).getByRole("button", { name: "Suspend Ada Obi" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByPlaceholderText(/why is this account/i), {
      target: { value: "Fraud report" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /confirm/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/open escrow/);
    expect(within(dialog).getByDisplayValue("Fraud report")).toBeInTheDocument();
  });
});

describe("AdminUsers loading", () => {
  it("offers Try again after a failed first load, and recovers", async () => {
    db.profileError = { message: "JWT expired" };
    renderPage();
    expect(await screen.findByText(/JWT expired/)).toBeInTheDocument();
    db.profileError = null;
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Ada Obi")).toBeInTheDocument();
  });

  it("does not hang on Loading when the read throws", async () => {
    db.profileThrows = true;
    renderPage();
    expect(await screen.findByText(/could not load users/i)).toBeInTheDocument();
    expect(screen.queryByText("Fetching users.")).not.toBeInTheDocument();
  });

  it("says the count matches the filter instead of calling it all registered users", async () => {
    renderPage();
    await rowOf("Ada Obi");
    expect(screen.getByText("registered users")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter by account state"), {
      target: { value: "suspended" },
    });
    expect(await screen.findByText(/users match/)).toBeInTheDocument();
    expect(screen.queryByText("registered users")).not.toBeInTheDocument();
  });
});
