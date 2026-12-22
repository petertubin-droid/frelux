/**
 * Admin > Marketplace Requests, as a member of staff uses it (2026-12-22).
 *
 * Until this screen, match requests and artisan nominations from
 * /pro-connect/liquidity could only be read in the database. The fake
 * database below keeps real rows and applies the same filters, ordering,
 * paging and update rules the page asks Supabase for, so every assertion is
 * about what is shown and what is saved, not about which mock was called.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

type Row = Record<string, unknown> & { id: string; created_at: string };

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  /** Simulates RLS: an update the policy refuses matches no rows. */
  updateAllowed: true,
  /** Simulates the triage migration not applied yet. */
  noteColumnMissing: false,
  /** Makes the next list read fail once. */
  failNextList: null as string | null,
  /** Holds list reads for one table until released. */
  holdTable: null as string | null,
  held: [] as Array<() => void>,
  updates: [] as Array<{ table: string; patch: Record<string, unknown> }>,
}));

vi.mock("@/lib/supabase", () => {
  type Filter = (row: Row) => boolean;
  const ilike = (value: unknown, pattern: string) =>
    String(value ?? "")
      .toLowerCase()
      .includes(pattern.replace(/%/g, "").toLowerCase());
  const builder = (table: string) => {
    const filters: Filter[] = [];
    let opts: { count?: string; head?: boolean } = {};
    let from = 0;
    let to = Infinity;
    let patch: Record<string, unknown> | null = null;
    const run = () => {
      const rows = (db.tables[table] ?? []).filter((r) =>
        filters.every((f) => f(r)),
      );
      if (patch) {
        db.updates.push({ table, patch });
        if (db.noteColumnMissing && "staff_note" in patch) {
          return {
            data: null,
            error: {
              code: "PGRST204",
              message:
                "Could not find the 'staff_note' column of 'marketplace_concierge_requests' in the schema cache",
            },
          };
        }
        if (!db.updateAllowed) return { data: [], error: null };
        rows.forEach((r) =>
          Object.assign(r, patch, {
            reviewed_at: "2026-12-22T15:30:00Z",
          }),
        );
        return { data: rows.map((r) => ({ ...r })), error: null };
      }
      if (opts.head) return { data: null, error: null, count: rows.length };
      if (db.failNextList) {
        const message = db.failNextList;
        db.failNextList = null;
        return { data: null, error: { message }, count: null };
      }
      const sorted = [...rows].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
      return {
        data: sorted.slice(from, to + 1).map((r) => ({ ...r })),
        error: null,
        count: opts.count ? rows.length : null,
      };
    };
    const q: Record<string, unknown> = {
      select: (_cols: string, o?: typeof opts) => {
        opts = o ?? {};
        return q;
      },
      update: (p: Record<string, unknown>) => {
        patch = p;
        return q;
      },
      eq: (col: string, value: unknown) => {
        filters.push((r) => r[col] === value);
        return q;
      },
      or: (expr: string) => {
        const parts = expr.split(",").map((p) => {
          const [col, , pattern] = p.split(".");
          return { col, pattern };
        });
        filters.push((r) => parts.some((p) => ilike(r[p.col], p.pattern)));
        return q;
      },
      order: () => q,
      range: (a: number, b: number) => {
        from = a;
        to = b;
        return q;
      },
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
        const go = () => Promise.resolve(run()).then(resolve, reject);
        if (db.holdTable === table && !patch && !opts.head) {
          db.held.push(go);
          return;
        }
        go();
      },
    };
    return q;
  };
  return { supabase: { from: (table: string) => builder(table) } };
});

import AdminMarketplaceRequests from "../admin/AdminMarketplaceRequests";

const REQ = "marketplace_concierge_requests";
const NOM = "marketplace_artisan_nominations";

const request = (over: Partial<Row>): Row => ({
  id: crypto.randomUUID(),
  local_ref: null,
  client_name: "Client",
  client_email: "client@example.com",
  territory_name: "Lekki Phase 1",
  country_code: "NG",
  trade_needed: "Tiler",
  project_budget_estimate: "",
  escrow_required: false,
  status: "received",
  staff_note: null,
  reviewed_at: null,
  created_at: "2026-12-01T09:00:00Z",
  ...over,
});

const nomination = (over: Partial<Row>): Row => ({
  id: crypto.randomUUID(),
  local_ref: null,
  client_email: "nominator@example.com",
  artisan_name: "Artisan",
  artisan_phone: "+234 803 555 0101",
  artisan_trade: "Plumber",
  location_city: "Abuja",
  escrow_contract_ref: null,
  verification_status: "pending_kyc",
  staff_note: null,
  reviewed_at: null,
  created_at: "2026-12-01T09:00:00Z",
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminMarketplaceRequests />
    </MemoryRouter>,
  );

const listed = () =>
  screen
    .queryAllByRole("button", { name: /^Open / })
    .map((b) => b.getAttribute("aria-label")!.replace(/^Open /, ""));

/** Close the dialog the way staff do; the page behind it is inert while open. */
const closeDialog = async () => {
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};

const row = (id: string) => db.tables[REQ].find((r) => r.id === id)!;

beforeEach(() => {
  db.tables = {
    [REQ]: [
      request({
        id: "r-ada",
        client_name: "Ada Okafor",
        client_email: "ada@example.com",
        trade_needed: "Electrician",
        project_budget_estimate: "NGN 4,500,000",
        escrow_required: true,
        local_ref: "cnc_1",
        created_at: "2026-12-20T10:00:00Z",
      }),
      request({
        id: "r-ben",
        client_name: "Ben Mensah",
        client_email: "ben@example.gh",
        territory_name: "East Legon",
        country_code: "GH",
        trade_needed: "Mason",
        status: "matched",
        created_at: "2026-12-18T10:00:00Z",
      }),
      request({
        id: "r-cara",
        client_name: "Cara Smith, Jr",
        client_email: "cara@example.co.uk",
        territory_name: "Manchester",
        country_code: "GB",
        trade_needed: "",
        created_at: "2026-12-19T10:00:00Z",
      }),
    ],
    [NOM]: [
      nomination({
        id: "n-musa",
        artisan_name: "Musa Bello",
        created_at: "2026-12-21T08:00:00Z",
      }),
    ],
  };
  db.updateAllowed = true;
  db.noteColumnMissing = false;
  db.failNextList = null;
  db.holdTable = null;
  db.held = [];
  db.updates = [];
});

describe("Admin > Marketplace Requests", () => {
  it("lists saved match requests newest first, with how many are new", async () => {
    renderPage();
    await waitFor(() =>
      expect(listed()).toEqual(["Ada Okafor", "Cara Smith, Jr", "Ben Mensah"]),
    );
    // Ada and Cara are 'received'; Ben is matched. Musa is a new nomination.
    const tabs = screen.getByRole("group", { name: "Which list" });
    await waitFor(() =>
      expect(
        within(tabs).getByRole("button", { name: /Match requests/ })
          .textContent,
      ).toContain("2 new"),
    );
    expect(
      within(tabs).getByRole("button", { name: /Artisan nominations/ })
        .textContent,
    ).toContain("1 new");
    const ada = screen.getByRole("button", { name: "Open Ada Okafor" });
    expect(ada.textContent).toContain("Electrician");
    expect(ada.textContent).toContain("NG");
    expect(ada.textContent).toContain("New");
    // A blank trade says so instead of leaving a gap.
    expect(
      screen.getByRole("button", { name: "Open Cara Smith, Jr" }).textContent,
    ).toContain("Trade not given");
  });

  it("filters by status and says when nothing matches", async () => {
    renderPage();
    await waitFor(() => expect(listed()).toHaveLength(3));
    const filters = screen.getByRole("group", { name: "Filter by status" });
    fireEvent.click(within(filters).getByRole("button", { name: "Matched" }));
    await waitFor(() => expect(listed()).toEqual(["Ben Mensah"]));
    fireEvent.click(within(filters).getByRole("button", { name: "Closed" }));
    await waitFor(() =>
      expect(screen.getByText("Nothing matches")).toBeTruthy(),
    );
    fireEvent.click(within(filters).getByRole("button", { name: "All" }));
    await waitFor(() => expect(listed()).toHaveLength(3));
  });

  it("searches name, email, territory and trade; a comma does not break it", async () => {
    renderPage();
    await waitFor(() => expect(listed()).toHaveLength(3));
    const box = screen.getByRole("searchbox", { name: "Search" });
    fireEvent.change(box, { target: { value: "legon" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(listed()).toEqual(["Ben Mensah"]));
    // "Smith, Jr" would split the or=() filter in two if sent raw.
    fireEvent.change(box, { target: { value: "Smith," } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(listed()).toEqual(["Cara Smith, Jr"]));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(listed()).toHaveLength(3));
  });

  it("opens a request with everything the visitor sent and ways to reply", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ada Okafor" }),
    );
    const dialog = await screen.findByRole("dialog");
    const text = dialog.textContent ?? "";
    expect(text).toContain("ada@example.com");
    expect(text).toContain("NGN 4,500,000");
    expect(text).toContain("Lekki Phase 1 · NG");
    expect(text).toContain("cnc_1");
    expect(text).toMatch(/Asked about escrow\s*Yes/);
    const mail = within(dialog)
      .getByRole("button", { name: /Email client/ })
      .closest("a")!;
    expect(mail.getAttribute("href")).toBe(
      "mailto:ada@example.com?subject=Your%20FRELUX%20Pro%20Connect%20match%20request",
    );
  });

  it("changing the status saves it, updates the list and the new count", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ada Okafor" }),
    );
    const dialog = await screen.findByRole("dialog");
    const statusGroup = within(dialog).getByRole("group", { name: "Status" });
    fireEvent.click(
      within(statusGroup).getByRole("button", { name: "Sent to trades" }),
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("status").textContent).toBe(
        "Status changed to Sent to trades.",
      ),
    );
    expect(row("r-ada").status).toBe("guild_dispatched");
    // Only the status column is sent: nothing the visitor typed.
    expect(db.updates).toEqual([
      { table: REQ, patch: { status: "guild_dispatched" } },
    ]);
    expect(
      within(statusGroup)
        .getByRole("button", { name: "Sent to trades" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(within(dialog).getByText(/Last changed/)).toBeTruthy();
    await closeDialog();
    expect(
      screen.getByRole("button", { name: "Open Ada Okafor" }).textContent,
    ).toContain("Sent to trades");
    const tabs = screen.getByRole("group", { name: "Which list" });
    await waitFor(() =>
      expect(
        within(tabs).getByRole("button", { name: /Match requests/ })
          .textContent,
      ).toContain("1 new"),
    );
  });

  it("a row moved out of the filtered status leaves that filtered list", async () => {
    renderPage();
    await waitFor(() => expect(listed()).toHaveLength(3));
    const filters = screen.getByRole("group", { name: "Filter by status" });
    fireEvent.click(within(filters).getByRole("button", { name: "New" }));
    await waitFor(() =>
      expect(listed()).toEqual(["Ada Okafor", "Cara Smith, Jr"]),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Open Cara Smith, Jr" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(within(dialog).getByRole("group", { name: "Status" })).getByRole(
        "button",
        { name: "Closed" },
      ),
    );
    await waitFor(() => expect(row("r-cara").status).toBe("closed"));
    await closeDialog();
    await waitFor(() => expect(listed()).toEqual(["Ada Okafor"]));
  });

  it("saves a private note, trimmed, and only when it changed", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ben Mensah" }),
    );
    const dialog = await screen.findByRole("dialog");
    const save = within(dialog).getByRole("button", { name: "Save note" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    const note = within(dialog).getByLabelText(
      "Staff note (not shown to the visitor)",
    );
    fireEvent.change(note, {
      target: { value: "  Called Ben; Kofi the mason starts Monday.  " },
    });
    expect((save as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() =>
      expect(within(dialog).getByRole("status").textContent).toBe(
        "Note saved.",
      ),
    );
    expect(row("r-ben").staff_note).toBe(
      "Called Ben; Kofi the mason starts Monday.",
    );
    expect(row("r-ben").status).toBe("matched");
    expect((save as HTMLButtonElement).disabled).toBe(true);
    await closeDialog();
    // The list marks it, so staff can see at a glance which have notes.
    expect(
      screen.getByRole("button", { name: "Open Ben Mensah" }).textContent,
    ).toContain("has note");
  });

  it("emptying a note clears it rather than saving spaces", async () => {
    db.tables[REQ][0].staff_note = "Old note";
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ada Okafor" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText("Staff note (not shown to the visitor)"),
      { target: { value: "   " } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(row("r-ada").staff_note).toBeNull());
  });

  it("says plainly when the database refuses a change, and shows nothing as saved", async () => {
    db.updateAllowed = false;
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ada Okafor" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(within(dialog).getByRole("group", { name: "Status" })).getByRole(
        "button",
        { name: "Matched" },
      ),
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("alert").textContent).toMatch(
        /Not saved: your account is not allowed to change this/,
      ),
    );
    expect(row("r-ada").status).toBe("received");
    expect(
      within(within(dialog).getByRole("group", { name: "Status" }))
        .getByRole("button", { name: "New" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("names the missing database update when notes cannot be saved yet", async () => {
    db.noteColumnMissing = true;
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open Ada Okafor" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText("Staff note (not shown to the visitor)"),
      { target: { value: "Call back" } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Save note" }));
    await waitFor(() =>
      expect(within(dialog).getByRole("alert").textContent).toContain(
        "20261222150000_marketplace_request_triage has not been applied",
      ),
    );
    // What was typed stays, so it can be saved once the update is applied.
    expect(
      (
        within(dialog).getByLabelText(
          "Staff note (not shown to the visitor)",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Call back");
  });

  it("a failed load shows the error with Try again, which recovers", async () => {
    db.failNextList =
      "permission denied for table marketplace_concierge_requests";
    renderPage();
    expect(await screen.findByText("Could not load")).toBeTruthy();
    expect(
      screen.getByText(
        "permission denied for table marketplace_concierge_requests",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(listed()).toHaveLength(3));
  });

  it("nominations: lists, opens with a call link, and saves the vetting status", async () => {
    renderPage();
    await waitFor(() => expect(listed()).toHaveLength(3));
    fireEvent.click(
      screen.getByRole("button", { name: /Artisan nominations/ }),
    );
    await waitFor(() => expect(listed()).toEqual(["Musa Bello"]));
    const filters = screen.getByRole("group", { name: "Filter by status" });
    expect(
      within(filters)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["All", "New", "Being checked", "Cleared", "Rejected"]);
    fireEvent.click(screen.getByRole("button", { name: "Open Musa Bello" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog)
        .getByRole("button", { name: /Call artisan/ })
        .closest("a")!
        .getAttribute("href"),
    ).toBe("tel:+2348035550101");
    expect(dialog.textContent).toContain("nominator@example.com");
    fireEvent.click(
      within(within(dialog).getByRole("group", { name: "Status" })).getByRole(
        "button",
        { name: "Being checked" },
      ),
    );
    await waitFor(() =>
      expect(db.tables[NOM][0].verification_status).toBe("guild_vetting"),
    );
    expect(db.updates).toEqual([
      { table: NOM, patch: { verification_status: "guild_vetting" } },
    ]);
    // 'Cleared' is honest that escrow payments are not live.
    fireEvent.click(
      within(within(dialog).getByRole("group", { name: "Status" })).getByRole(
        "button",
        { name: "Cleared" },
      ),
    );
    await waitFor(() =>
      expect(dialog.textContent).toContain("Escrow payments are not live yet"),
    );
  });

  it("a slow answer for the old tab never replaces the new tab's list", async () => {
    db.holdTable = REQ;
    renderPage();
    // The requests read is held; switch to nominations before it answers.
    fireEvent.click(
      screen.getByRole("button", { name: /Artisan nominations/ }),
    );
    await waitFor(() => expect(listed()).toEqual(["Musa Bello"]));
    db.holdTable = null;
    db.held.forEach((go) => go());
    await new Promise((r) => setTimeout(r, 20));
    expect(listed()).toEqual(["Musa Bello"]);
  });

  it("pages through long lists", async () => {
    db.tables[REQ] = Array.from({ length: 30 }, (_, i) =>
      request({
        id: `bulk-${i}`,
        client_name: `Client ${String(i).padStart(2, "0")}`,
        created_at: `2026-12-${String((i % 28) + 1).padStart(2, "0")}T${String(
          10 + (i % 10),
        ).padStart(2, "0")}:00:00Z`,
      }),
    );
    renderPage();
    await waitFor(() => expect(listed()).toHaveLength(25));
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    await waitFor(() => expect(listed()).toHaveLength(5));
  });
});
