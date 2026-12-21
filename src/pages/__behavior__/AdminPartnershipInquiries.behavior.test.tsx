/**
 * Partnership inquiries admin: reading, triaging and deleting submissions from
 * the public Partners page, against an in-memory table that honours paging.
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

type Row = { id: string; name: string; status: string; [k: string]: unknown };
const db = vi.hoisted(() => ({
  rows: [] as Row[],
  listError: null as null | { message: string },
  writes: [] as { op: string; id: string; status?: string }[],
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: (_c: string, opts?: { head?: boolean }) =>
        opts?.head
          ? Promise.resolve({ count: db.rows.length, error: null })
          : {
              order: () => ({
                range: async (from: number, to: number) =>
                  db.listError
                    ? { data: null, error: db.listError }
                    : { data: db.rows.slice(from, to + 1), error: null },
              }),
            },
      update: (patch: { status: string }) => ({
        eq: async (_k: string, id: string) => {
          db.writes.push({ op: "update", id, status: patch.status });
          db.rows = db.rows.map((r) => (r.id === id ? { ...r, ...patch } : r));
          return { error: null };
        },
      }),
      delete: () => ({
        eq: async (_k: string, id: string) => {
          db.writes.push({ op: "delete", id });
          db.rows = db.rows.filter((r) => r.id !== id);
          return { error: null };
        },
      }),
    }),
  },
}));

import AdminPartnershipInquiries from "@/pages/admin/AdminPartnershipInquiries";

const make = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `q${i + 1}`,
    name: `Sender ${i + 1}`,
    email: `s${i + 1}@example.com`,
    company: null,
    interest: "partner",
    message: `Message ${i + 1}`,
    status: "new",
    created_at: "2026-10-07T09:00:00Z",
  }));

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminPartnershipInquiries />
    </MemoryRouter>,
  );
}

function cardOf(name: string) {
  return screen.getByText(name).closest(".card") as HTMLElement;
}

describe("AdminPartnershipInquiries behaviour", () => {
  const confirmMock = vi.fn(() => true);
  beforeEach(() => {
    db.rows = make(3);
    db.listError = null;
    db.writes = [];
    confirmMock.mockReset();
    confirmMock.mockReturnValue(true);
    vi.stubGlobal("confirm", confirmMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("marks a new inquiry reviewed on opening, then responded", async () => {
    renderPage();
    await screen.findByText("Sender 1");
    fireEvent.click(
      within(cardOf("Sender 1")).getByRole("button", { name: /view/i }),
    );
    expect(await screen.findByText("Message 1")).toBeInTheDocument();
    await waitFor(() =>
      expect(db.writes).toContainEqual({
        op: "update",
        id: "q1",
        status: "reviewed",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /mark responded/i }));
    await waitFor(() =>
      expect(db.writes).toContainEqual({
        op: "update",
        id: "q1",
        status: "responded",
      }),
    );
    expect(
      screen.queryByRole("button", { name: /mark responded/i }),
    ).not.toBeInTheDocument();
  });

  it("does not delete when the confirmation is cancelled", async () => {
    confirmMock.mockReturnValue(false);
    renderPage();
    await screen.findByText("Sender 2");
    fireEvent.click(
      within(cardOf("Sender 2")).getByRole("button", { name: /delete/i }),
    );
    expect(db.writes).toEqual([]);
    expect(screen.getByText("Sender 2")).toBeInTheDocument();
  });

  it("updates the count and pulls the next inquiry up after a delete", async () => {
    db.rows = make(26);
    renderPage();
    expect(await screen.findByText(/Showing 1.25 of 26/)).toBeInTheDocument();
    expect(screen.queryByText("Sender 26")).not.toBeInTheDocument();
    fireEvent.click(
      within(cardOf("Sender 1")).getByRole("button", { name: /delete/i }),
    );
    expect(await screen.findByText(/Showing 1.25 of 25/)).toBeInTheDocument();
    expect(screen.queryByText("Sender 1")).not.toBeInTheDocument();
    expect(screen.getByText("Sender 26")).toBeInTheDocument();
  });

  it("steps back a page when the last inquiry on a later page is deleted", async () => {
    db.rows = make(26);
    renderPage();
    await screen.findByText(/Showing 1.25 of 26/);
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(await screen.findByText("Sender 26")).toBeInTheDocument();
    fireEvent.click(
      within(cardOf("Sender 26")).getByRole("button", { name: /delete/i }),
    );
    expect(await screen.findByText(/Showing 1.25 of 25/)).toBeInTheDocument();
    expect(screen.getByText("Sender 1")).toBeInTheDocument();
    expect(screen.queryByText("No inquiries")).not.toBeInTheDocument();
  });

  it("shows the read error instead of claiming there are no inquiries", async () => {
    db.listError = {
      message: "permission denied for table partnership_inquiries",
    };
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /permission denied/,
    );
    expect(screen.queryByText("No inquiries")).not.toBeInTheDocument();
  });

  it("shows the empty state when the table really is empty", async () => {
    db.rows = [];
    renderPage();
    expect(await screen.findByText("No inquiries")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
