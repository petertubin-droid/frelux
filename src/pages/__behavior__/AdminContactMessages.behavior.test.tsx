/**
 * Contact messages admin: reading, triaging, replying to and deleting
 * submissions from the public contact form, against an in-memory table that
 * honours paging and models row-level security refusals (no error, no rows).
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
};
const db = vi.hoisted(() => ({
  rows: [] as Row[],
  listError: null as null | { message: string },
  listThrows: false,
  updateError: null as null | { message: string },
  rlsRefuses: false,
  writes: [] as { op: string; id: string; status?: string }[],
  hold: null as null | Promise<void>,
}));

// A write builder that runs once, whether awaited directly or after
// `.select("id")` (the shape PostgREST uses to return the changed rows).
const settle = vi.hoisted(
  () =>
    <T,>(run: () => Promise<T>) => {
      let p: Promise<T> | null = null;
      const go = () => (p ??= run());
      return {
        select: () => go(),
        then: (ok: (v: T) => unknown, ko?: (e: unknown) => unknown) =>
          go().then(ok, ko),
      };
    },
);

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: (_c: string, opts?: { head?: boolean }) =>
        opts?.head
          ? Promise.resolve({ count: db.rows.length, error: null })
          : {
              order: () => ({
                range: async (from: number, to: number) => {
                  if (db.listThrows) throw new TypeError("Failed to fetch");
                  return db.listError
                    ? { data: null, error: db.listError }
                    : { data: db.rows.slice(from, to + 1), error: null };
                },
              }),
            },
      update: (patch: { status: string }) => ({
        eq: (_k: string, id: string) =>
          settle(async () => {
            db.writes.push({ op: "update", id, status: patch.status });
            if (db.hold) await db.hold;
            if (db.updateError) return { data: null, error: db.updateError };
            if (db.rlsRefuses) return { data: [], error: null };
            db.rows = db.rows.map((r) => (r.id === id ? { ...r, ...patch } : r));
            return { data: [{ id }], error: null };
          }),
      }),
      delete: () => ({
        eq: (_k: string, id: string) =>
          settle(async () => {
            db.writes.push({ op: "delete", id });
            if (db.rlsRefuses) return { data: [], error: null };
            db.rows = db.rows.filter((r) => r.id !== id);
            return { data: [{ id }], error: null };
          }),
      }),
    }),
  },
}));

import AdminContactMessages from "@/pages/admin/AdminContactMessages";

const make = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i + 1}`,
    name: `Sender ${i + 1}`,
    email: `s${i + 1}@example.com`,
    subject: `Subject ${i + 1}`,
    message: `Body of message ${i + 1}`,
    status: "new",
    created_at: "2026-11-20T10:00:00Z",
  }));

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminContactMessages />
    </MemoryRouter>,
  );
}

// Cards are looked up in the DOM, not by role: an open modal hides the page
// behind it from the accessibility tree.
function cardOf(subject: string) {
  const card = Array.from(document.querySelectorAll<HTMLElement>(".card")).find(
    (c) => c.querySelector("h3")?.textContent === subject,
  );
  if (!card) throw new Error(`No card for ${subject}`);
  return card;
}

async function open(subject: string) {
  await screen.findByText(subject);
  fireEvent.click(
    within(cardOf(subject)).getByRole("button", { name: /view/i }),
  );
  return screen.findByRole("dialog");
}

describe("AdminContactMessages behaviour", () => {
  const confirmMock = vi.fn(() => true);
  beforeEach(() => {
    db.rows = make(3);
    db.listError = null;
    db.listThrows = false;
    db.updateError = null;
    db.rlsRefuses = false;
    db.writes = [];
    db.hold = null;
    confirmMock.mockReset();
    confirmMock.mockReturnValue(true);
    vi.stubGlobal("confirm", confirmMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("marks a new message read on opening, then replied, and the card follows", async () => {
    renderPage();
    const dialog = await open("Subject 1");
    expect(within(dialog).getByText("Body of message 1")).toBeInTheDocument();
    await waitFor(() =>
      expect(db.writes).toContainEqual({ op: "update", id: "m1", status: "read" }),
    );
    await waitFor(() =>
      expect(within(cardOf("Subject 1")).getByText("read")).toBeInTheDocument(),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: /mark replied/i }));
    await waitFor(() =>
      expect(within(cardOf("Subject 1")).getByText("replied")).toBeInTheDocument(),
    );
    expect(
      within(dialog).queryByRole("button", { name: /mark replied/i }),
    ).not.toBeInTheDocument();
  });

  it("offers a real reply link with the subject and address encoded", async () => {
    db.rows[0] = {
      ...db.rows[0],
      email: "ada+site@example.com",
      subject: "Paint & screed quote?",
    };
    renderPage();
    const dialog = await open("Paint & screed quote?");
    const link = within(dialog).getByRole("link", { name: /reply by email/i });
    expect(link).toHaveAttribute(
      "href",
      "mailto:ada%2Bsite%40example.com?subject=Re%3A%20Paint%20%26%20screed%20quote%3F",
    );
    // A link must not wrap a button: two nested controls, one tab stop lost.
    expect(within(link).queryByRole("button")).not.toBeInTheDocument();
  });

  it("says the status was not saved when row-level security refuses it, inside the dialog", async () => {
    db.rlsRefuses = true;
    renderPage();
    const dialog = await open("Subject 1");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /not saved/i,
    );
    expect(within(cardOf("Subject 1")).getByText("new")).toBeInTheDocument();
  });

  it("shows a failed status change inside the open dialog", async () => {
    db.rows[0].status = "read";
    db.updateError = { message: "network down" };
    renderPage();
    const dialog = await open("Subject 1");
    fireEvent.click(within(dialog).getByRole("button", { name: /archive/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /network down/,
    );
    expect(within(cardOf("Subject 1")).getByText("read")).toBeInTheDocument();
  });

  it("writes once when Mark replied is pressed twice quickly", async () => {
    db.rows[0].status = "read";
    let release!: () => void;
    db.hold = new Promise<void>((r) => (release = r));
    renderPage();
    const dialog = await open("Subject 1");
    const btn = within(dialog).getByRole("button", { name: /mark replied/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    release();
    await waitFor(() =>
      expect(within(cardOf("Subject 1")).getByText("replied")).toBeInTheDocument(),
    );
    expect(db.writes.filter((w) => w.status === "replied")).toHaveLength(1);
  });

  it("updates the count and pulls the next message up after a delete", async () => {
    db.rows = make(26);
    renderPage();
    expect(await screen.findByText(/Showing 1.25 of 26/)).toBeInTheDocument();
    expect(screen.queryByText("Subject 26")).not.toBeInTheDocument();
    fireEvent.click(
      within(cardOf("Subject 1")).getByRole("button", { name: /delete/i }),
    );
    expect(await screen.findByText(/Showing 1.25 of 25/)).toBeInTheDocument();
    expect(screen.queryByText("Subject 1")).not.toBeInTheDocument();
    expect(screen.getByText("Subject 26")).toBeInTheDocument();
  });

  it("steps back a page when the last message on a later page is deleted", async () => {
    db.rows = make(26);
    renderPage();
    await screen.findByText(/Showing 1.25 of 26/);
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(await screen.findByText("Subject 26")).toBeInTheDocument();
    fireEvent.click(
      within(cardOf("Subject 26")).getByRole("button", { name: /delete/i }),
    );
    expect(await screen.findByText(/Showing 1.25 of 25/)).toBeInTheDocument();
    expect(screen.getByText("Subject 1")).toBeInTheDocument();
    expect(screen.queryByText("No messages")).not.toBeInTheDocument();
  });

  it("keeps the card and says so when a delete is refused", async () => {
    db.rlsRefuses = true;
    renderPage();
    await screen.findByText("Subject 2");
    fireEvent.click(
      within(cardOf("Subject 2")).getByRole("button", { name: /delete/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/not deleted/i);
    expect(screen.getByText("Subject 2")).toBeInTheDocument();
  });

  it("does not delete when the confirmation is cancelled", async () => {
    confirmMock.mockReturnValue(false);
    renderPage();
    await screen.findByText("Subject 2");
    fireEvent.click(
      within(cardOf("Subject 2")).getByRole("button", { name: /delete/i }),
    );
    expect(db.writes).toEqual([]);
    expect(screen.getByText("Subject 2")).toBeInTheDocument();
  });

  it("shows a read error, not an empty inbox, and Try again recovers", async () => {
    db.listError = { message: "permission denied for table contact_messages" };
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/permission denied/);
    expect(screen.queryByText("No messages")).not.toBeInTheDocument();
    db.listError = null;
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Subject 1")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not hang on Loading when the read throws", async () => {
    db.listThrows = true;
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);
    expect(screen.queryByText(/Fetching contact messages/)).not.toBeInTheDocument();
  });

  it("shows the empty state when the inbox really is empty", async () => {
    db.rows = [];
    renderPage();
    expect(await screen.findByText("No messages")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
