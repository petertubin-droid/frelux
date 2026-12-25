import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  within,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * Admin → Ads → Placements, the way an admin uses it: switch slots on and
 * off, reorder them, delete them, and add or edit one in the form.
 *
 * The table is in memory and behaves like PostgREST: filters apply, writes
 * hand back only the rows they changed when asked with .select(), and a row
 * security refusal is "no error, no rows".
 */

type Row = Record<string, unknown>;
type Err = { message: string; code?: string };
type Result = { data: unknown; error: Err | null };
type Op = "select" | "insert" | "update" | "delete";

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  /** Tables whose writes row security refuses (no error, nothing changed). */
  refuse: new Set<string>(),
  /** Make one table operation fail or throw. */
  fail: new Map<string, Err | "throw">(),
  /** Hold writes on a table until released (to test double taps). */
  hold: null as null | {
    table: string;
    release: () => void;
    wait: Promise<void>;
  },
  writes: [] as Array<{
    table: string;
    op: Op;
    payload?: unknown;
    filters: Record<string, unknown>;
  }>,
  clearAdConfigCache: vi.fn(),
  nextId: 1,
}));

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: { id: "admin-1" }, loading: false })),
  useAuthSafe: vi.fn(() => ({ user: { id: "admin-1" }, loading: false })),
}));

vi.mock("@/lib/ad-config", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ad-config")>("@/lib/ad-config");
  return {
    ...actual,
    clearAdConfigCache: () => db.clearAdConfigCache(),
    fetchAdConfig: vi.fn(async () => null),
  };
});

function chain(table: string, op: Op, payload?: unknown) {
  const filters: Record<string, unknown> = {};
  const preds: Array<(r: Row) => boolean> = [];
  let wantRows = op === "select";
  let single = false;

  const run = async (): Promise<Result> => {
    const key = `${table}:${op}`;
    const f = db.fail.get(key);
    if (f === "throw") throw new Error(`${table} connection dropped`);
    if (f) return { data: null, error: f };
    if (op !== "select") {
      db.writes.push({ table, op, payload, filters: { ...filters } });
      if (db.hold && db.hold.table === table) await db.hold.wait;
    }
    const rows = (db.tables[table] ??= []);
    const match = rows.filter((r) => preds.every((p) => p(r)));
    let out: Row[] = [];
    if (op === "select") out = match;
    else if (db.refuse.has(table)) out = [];
    else if (op === "update") {
      match.forEach((r) => Object.assign(r, payload as Row));
      out = match;
    } else if (op === "delete") {
      db.tables[table] = rows.filter((r) => !match.includes(r));
      out = match;
    } else if (op === "insert") {
      const items = (Array.isArray(payload) ? payload : [payload]) as Row[];
      for (const it of items) {
        if (
          rows.some((r) =>
            table === "ad_placements"
              ? r.placement_key === it.placement_key
              : r.slug === it.slug,
          )
        )
          return {
            data: null,
            error: {
              message: "duplicate key value violates unique constraint",
              code: "23505",
            },
          };
      }
      out = items.map((it) => ({ id: `new-${db.nextId++}`, ...it }));
      rows.push(...out);
    }
    const data = wantRows ? out.map((r) => ({ ...r })) : null;
    if (single)
      return { data: (data as Row[] | null)?.[0] ?? null, error: null };
    return { data, error: null };
  };

  const c: Record<string, unknown> = {
    select: () => {
      wantRows = true;
      return c;
    },
    order: () => c,
    limit: () => c,
    eq: (col: string, val: unknown) => {
      filters[col] = val;
      preds.push((r) => r[col] === val);
      return c;
    },
    not: (col: string) => {
      preds.push((r) => r[col] != null);
      return c;
    },
    neq: () => c,
    in: () => c,
    gte: () => c,
    maybeSingle: () => {
      single = true;
      return run();
    },
    then: (ok?: (v: Result) => unknown, bad?: (e: unknown) => unknown) =>
      run().then(ok, bad),
  };
  return c;
}

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: { id: "admin-1" } },
        error: null,
      })),
    },
    from: (table: string) => ({
      select: () => chain(table, "select"),
      insert: (p: unknown) => chain(table, "insert", p),
      update: (p: unknown) => chain(table, "update", p),
      delete: () => chain(table, "delete"),
    }),
  },
}));

import AdminAds from "@/pages/admin/AdminAds";

function placement(over: Row): Row {
  return {
    placement_type: "banner",
    page_target: "home",
    is_active: true,
    provider_ids: ["p-adsense"],
    ad_unit_ids: { "p-adsense": "123" },
    display_rules: {},
    created_at: "",
    updated_at: "",
    ...over,
  };
}

beforeEach(() => {
  db.refuse.clear();
  db.fail.clear();
  db.hold = null;
  db.writes.length = 0;
  db.nextId = 1;
  db.clearAdConfigCache.mockClear();
  db.tables = {
    site_settings: [
      { id: "s1", ad_provider_mode: "auto", ad_provider_slug: null },
    ],
    ad_providers: [
      {
        id: "p-adsense",
        name: "Google AdSense",
        slug: "google_adsense",
        provider_type: "display",
        priority: 1,
        is_active: true,
        is_system: true,
        credentials: { publisher_id: "ca-pub-1" },
        settings: {},
      },
    ],
    // Stored in display order; three share sort_order 0 as new rows do.
    ad_placements: [
      placement({
        id: "pl-a",
        placement_key: "home_top",
        placement_name: "Home Top",
        sort_order: 0,
      }),
      placement({
        id: "pl-b",
        placement_key: "home_mid",
        placement_name: "Home Mid",
        sort_order: 0,
      }),
      placement({
        id: "pl-c",
        placement_key: "home_end",
        placement_name: "Home End",
        sort_order: 0,
      }),
    ],
  };
  vi.stubGlobal(
    "confirm",
    vi.fn(() => true),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AdminAds />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const stored = (id: string) =>
  db.tables.ad_placements.find((r) => r.id === id) as Row;

async function openPlacements(user: ReturnType<typeof userEvent.setup>) {
  renderPage();
  await screen.findByRole("switch", { name: "Active: Google AdSense" });
  await user.click(screen.getByRole("button", { name: "Placements" }));
}

async function ready(user: ReturnType<typeof userEvent.setup>) {
  await openPlacements(user);
  await screen.findByRole("switch", { name: "Active: Home Top" });
}

function cardOrder(): string[] {
  return screen
    .getAllByRole("switch", { name: /^Active: Home/ })
    .map((el) => el.getAttribute("aria-label")!.replace("Active: ", ""));
}

describe("Admin Ads → Placements: loading", () => {
  it("a failed read is not shown as '0 placements', and Try again recovers", async () => {
    const user = userEvent.setup();
    db.fail.set("ad_placements:select", { message: "network down" });
    await openPlacements(user);
    expect(
      await screen.findByText(
        /Ad placements could not be loaded: network down/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/0 placements/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Add Placement/ })).toBeNull();

    db.fail.clear();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/3 placements/)).toBeInTheDocument();
  });

  it("a failed providers read is not shown as every slot being dead", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("switch", { name: "Active: Google AdSense" });
    db.fail.set("ad_providers:select", { message: "providers forbidden" });
    await user.click(screen.getByRole("button", { name: "Placements" }));
    expect(
      await screen.findByText(
        /Ad providers could not be loaded: providers forbidden/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no fillable ad unit/)).toBeNull();
  });
});

describe("Admin Ads → Placements: switching", () => {
  it("switching a slot off saves and flips it", async () => {
    const user = userEvent.setup();
    await ready(user);
    await user.click(screen.getByRole("switch", { name: "Active: Home Mid" }));
    await waitFor(() => expect(stored("pl-b").is_active).toBe(false));
    expect(
      screen.getByRole("switch", { name: "Active: Home Mid" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(db.clearAdConfigCache).toHaveBeenCalled();
  });

  it("a switch refused by row security stays on and says so", async () => {
    const user = userEvent.setup();
    await ready(user);
    db.refuse.add("ad_placements");
    await user.click(screen.getByRole("switch", { name: "Active: Home Mid" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      '"Home Mid" was not switched off: the change was refused',
    );
    expect(
      screen.getByRole("switch", { name: "Active: Home Mid" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(db.clearAdConfigCache).not.toHaveBeenCalled();
  });

  it("a failed switch keeps the list on screen, and the banner can be dismissed", async () => {
    const user = userEvent.setup();
    await ready(user);
    db.fail.set("ad_placements:update", { message: "timeout" });
    await user.click(screen.getByRole("switch", { name: "Active: Home Top" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("timeout");
    expect(cardOrder()).toEqual(["Home Top", "Home Mid", "Home End"]);
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a double tap writes once", async () => {
    const user = userEvent.setup();
    await ready(user);
    let release!: () => void;
    const wait = new Promise<void>((r) => (release = r));
    db.hold = { table: "ad_placements", release, wait };
    const sw = screen.getByRole("switch", { name: "Active: Home Top" });
    fireEvent.click(sw);
    fireEvent.click(sw);
    release();
    await waitFor(() => expect(stored("pl-a").is_active).toBe(false));
    expect(db.writes.filter((w) => w.op === "update")).toHaveLength(1);
  });
});

describe("Admin Ads → Placements: ordering", () => {
  it("placements sharing a sort order can still be moved (renumbered 1..n)", async () => {
    const user = userEvent.setup();
    await ready(user);
    await user.click(screen.getByRole("button", { name: "Move up: Home End" }));
    await waitFor(() =>
      expect(cardOrder()).toEqual(["Home Top", "Home End", "Home Mid"]),
    );
    expect(stored("pl-a").sort_order).toBe(1);
    expect(stored("pl-c").sort_order).toBe(2);
    expect(stored("pl-b").sort_order).toBe(3);
  });

  it("distinct sort orders are swapped", async () => {
    db.tables.ad_placements[0].sort_order = 10;
    db.tables.ad_placements[1].sort_order = 20;
    db.tables.ad_placements[2].sort_order = 30;
    const user = userEvent.setup();
    await ready(user);
    await user.click(
      screen.getByRole("button", { name: "Move down: Home Top" }),
    );
    await waitFor(() =>
      expect(cardOrder()).toEqual(["Home Mid", "Home Top", "Home End"]),
    );
    expect(stored("pl-a").sort_order).toBe(20);
    expect(stored("pl-b").sort_order).toBe(10);
    expect(db.writes.filter((w) => w.op === "update")).toHaveLength(2);
  });

  it("a refused move leaves the order alone and says so", async () => {
    const user = userEvent.setup();
    await ready(user);
    db.refuse.add("ad_placements");
    await user.click(screen.getByRole("button", { name: "Move up: Home End" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      '"Home End" was not moved',
    );
    expect(cardOrder()).toEqual(["Home Top", "Home Mid", "Home End"]);
  });
});

describe("Admin Ads → Placements: deleting", () => {
  it("delete removes the card after the database confirms", async () => {
    const user = userEvent.setup();
    await ready(user);
    await user.click(screen.getByRole("button", { name: "Delete Home Mid" }));
    await waitFor(() => expect(cardOrder()).toEqual(["Home Top", "Home End"]));
    expect(stored("pl-b")).toBeUndefined();
  });

  it("a refused delete keeps the card and says it was not deleted", async () => {
    const user = userEvent.setup();
    await ready(user);
    db.refuse.add("ad_placements");
    await user.click(screen.getByRole("button", { name: "Delete Home Mid" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      '"Home Mid" was not deleted',
    );
    expect(cardOrder()).toContain("Home Mid");
  });

  it("cancelling the confirm writes nothing", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );
    const user = userEvent.setup();
    await ready(user);
    await user.click(screen.getByRole("button", { name: "Delete Home Mid" }));
    expect(db.writes).toHaveLength(0);
  });
});

describe("Admin Ads → Placements: the form", () => {
  async function openEdit(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ) {
    await ready(user);
    await user.click(screen.getByRole("button", { name: `Edit ${name}` }));
    return screen.findByRole("dialog");
  }

  it("an edit refused by row security keeps the form open with 'Not saved'", async () => {
    const user = userEvent.setup();
    const dialog = await openEdit(user, "Home Mid");
    db.refuse.add("ad_placements");
    await user.click(within(dialog).getByRole("button", { name: /^Save/ }));
    expect(
      await within(dialog).findByText(/Not saved: the change was refused/),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("a duplicate key is explained in words", async () => {
    const user = userEvent.setup();
    await ready(user);
    await user.click(screen.getByRole("button", { name: /Add Placement/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Placement Name/), {
      target: { value: "Home Top" },
    });
    const key = within(dialog).getByLabelText(/Placement Key/);
    fireEvent.change(key, { target: { value: "home_top" } });
    await user.click(within(dialog).getByRole("button", { name: /^Save/ }));
    expect(
      await within(dialog).findByText(
        /another placement already uses the key "home_top"/,
      ),
    ).toBeInTheDocument();
    expect(db.tables.ad_placements).toHaveLength(3);
  });

  it("a thrown save is reported, and the Save button comes back", async () => {
    const user = userEvent.setup();
    const dialog = await openEdit(user, "Home Mid");
    db.fail.set("ad_placements:update", "throw");
    await user.click(within(dialog).getByRole("button", { name: /^Save/ }));
    expect(
      await within(dialog).findByText(
        /Not saved: ad_placements connection dropped/,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /^Save/ }),
    ).not.toBeDisabled();
  });

  it("a successful edit closes the form and rereads the list", async () => {
    const user = userEvent.setup();
    const dialog = await openEdit(user, "Home Mid");
    fireEvent.change(within(dialog).getByLabelText(/Placement Name/), {
      target: { value: "Home Middle" },
    });
    await user.click(within(dialog).getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      await screen.findByRole("switch", { name: "Active: Home Middle" }),
    ).toBeInTheDocument();
    expect(stored("pl-b").placement_name).toBe("Home Middle");
  });
});
