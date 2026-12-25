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
 * Admin → Ads → Providers, the way an admin uses it: switch networks on and
 * off, reorder them, edit, delete, import, and set who may fill every slot.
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
        if (rows.some((r) => r.slug === it.slug))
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

function provider(over: Row): Row {
  return {
    provider_type: "display",
    is_active: true,
    credentials: {},
    settings: {},
    is_system: false,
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
      { id: "s1", ad_provider_mode: "adsense_only", ad_provider_slug: null },
    ],
    ad_providers: [
      provider({
        id: "p-adsense",
        name: "Google AdSense",
        slug: "google_adsense",
        priority: 1,
        is_system: true,
      }),
      provider({
        id: "p-monetag",
        name: "Monetag",
        slug: "monetag",
        provider_type: "mixed",
        priority: 2,
        is_system: true,
      }),
      provider({
        id: "p-partner",
        name: "Local Partner",
        slug: "local_partner",
        priority: 3,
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

function stored(id: string): Row {
  return db.tables.ad_providers.find((r) => r.id === id) as Row;
}

/** Provider names in the order the cards show them. */
function cardOrder(): string[] {
  return screen
    .getAllByRole("switch", { name: /^Active: / })
    .map((el) => el.getAttribute("aria-label")!.replace("Active: ", ""));
}

async function ready() {
  await screen.findByRole("switch", { name: "Active: Google AdSense" });
}

describe("Admin Ads → Providers: loading", () => {
  it("a failed read says so with Try again, and shows no list or Add button to act on", async () => {
    db.fail.set("ad_providers:select", { message: "network down" });
    const user = userEvent.setup();
    renderPage();

    const alert = await screen.findByText(
      /Ad providers could not be loaded: network down/,
    );
    expect(alert).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add Provider/ }),
    ).not.toBeInTheDocument();

    db.fail.clear();
    const tabAlert = screen
      .getAllByRole("alert")
      .find((el) =>
        /Ad providers could not be loaded/.test(el.textContent ?? ""),
      )!;
    await user.click(
      within(tabAlert).getByRole("button", { name: "Try again" }),
    );
    await ready();
    expect(cardOrder()).toEqual(["Google AdSense", "Monetag", "Local Partner"]);
  });
});

describe("Admin Ads → Providers: switches", () => {
  it("switching a provider off saves it, shows Off and clears the ad cache", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(screen.getByRole("switch", { name: "Active: Monetag" }));

    await waitFor(() => expect(stored("p-monetag").is_active).toBe(false));
    expect(
      screen.getByRole("switch", { name: "Active: Monetag" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(db.clearAdConfigCache).toHaveBeenCalled();
  });

  it("a switch refused by row security stays on, says it was not saved, and keeps the list", async () => {
    db.refuse.add("ad_providers");
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(screen.getByRole("switch", { name: "Active: Monetag" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Monetag was not switched off/,
    );
    expect(
      screen.getByRole("switch", { name: "Active: Monetag" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(cardOrder()).toHaveLength(3);
    expect(db.clearAdConfigCache).not.toHaveBeenCalled();
  });

  it("a failed write keeps every provider on screen instead of replacing the tab with an error", async () => {
    db.fail.set("ad_providers:update", { message: "timeout" });
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(
      screen.getByRole("switch", { name: "Display ads: Google AdSense" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Display ads for Google AdSense were not hidden: timeout",
    );
    expect(cardOrder()).toEqual(["Google AdSense", "Monetag", "Local Partner"]);
    expect(
      screen.getByRole("button", { name: /Add Provider/ }),
    ).toBeInTheDocument();
  });

  it("a quick double tap on a switch writes once", async () => {
    let release!: () => void;
    db.hold = {
      table: "ad_providers",
      release: () => release(),
      wait: new Promise<void>((r) => (release = r)),
    };
    const user = userEvent.setup();
    renderPage();
    await ready();

    const sw = screen.getByRole("switch", { name: "Active: Local Partner" });
    await user.click(sw);
    await user.click(sw);
    release();

    await waitFor(() => expect(stored("p-partner").is_active).toBe(false));
    expect(db.writes.filter((w) => w.op === "update")).toHaveLength(1);
  });
});

describe("Admin Ads → Providers: order", () => {
  it("moving a provider up swaps the two priorities", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(
      screen.getByRole("button", { name: "Move up: Local Partner" }),
    );

    await waitFor(() =>
      expect(cardOrder()).toEqual([
        "Google AdSense",
        "Local Partner",
        "Monetag",
      ]),
    );
    expect(stored("p-partner").priority).toBe(2);
    expect(stored("p-monetag").priority).toBe(3);
  });

  it("moving works when providers share a priority (all left at the default 99)", async () => {
    for (const r of db.tables.ad_providers) r.priority = 99;
    const user = userEvent.setup();
    renderPage();
    await ready();
    const before = cardOrder();
    const last = before[2];

    await user.click(screen.getByRole("button", { name: `Move up: ${last}` }));

    await waitFor(() => expect(cardOrder()[1]).toBe(last));
    const priorities = db.tables.ad_providers
      .map((r) => r.priority as number)
      .sort();
    expect(priorities).toEqual([1, 2, 3]);
  });

  it("a refused move re-reads and says it was not moved", async () => {
    db.refuse.add("ad_providers");
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(
      screen.getByRole("button", { name: "Move up: Local Partner" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Local Partner was not moved/,
    );
    expect(cardOrder()).toEqual(["Google AdSense", "Monetag", "Local Partner"]);
  });
});

describe("Admin Ads → Providers: delete", () => {
  it("deletes a custom provider after confirming", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(
      screen.getByRole("button", { name: "Delete Local Partner" }),
    );

    await waitFor(() =>
      expect(cardOrder()).toEqual(["Google AdSense", "Monetag"]),
    );
    expect(stored("p-partner")).toBeUndefined();
    // Built-in providers offer no delete at all.
    expect(
      screen.queryByRole("button", { name: "Delete Google AdSense" }),
    ).not.toBeInTheDocument();
  });

  it("a refused delete keeps the card and says it was not deleted", async () => {
    db.refuse.add("ad_providers");
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(
      screen.getByRole("button", { name: "Delete Local Partner" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Local Partner was not deleted.",
    );
    expect(cardOrder()).toContain("Local Partner");
  });
});

describe("Admin Ads → Providers: add and edit", () => {
  async function openEdit(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ) {
    await user.click(screen.getByRole("button", { name: `Edit ${name}` }));
    return screen.findByRole("dialog");
  }

  it("emptying the priority box never saves the provider as priority 0 (first everywhere)", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();
    const dialog = await openEdit(user, "Local Partner");

    const prio = within(dialog).getByLabelText(/Priority/);
    fireEvent.change(prio, { target: { value: "" } });
    await user.click(within(dialog).getByRole("button", { name: /Save/ }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(stored("p-partner").priority).toBe(3);
  });

  it("a fractional priority is refused", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();
    const dialog = await openEdit(user, "Local Partner");

    const prio = within(dialog).getByLabelText(/Priority/);
    fireEvent.change(prio, { target: { value: "2.5" } });
    await user.click(within(dialog).getByRole("button", { name: /Save/ }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent(/whole number/);
    expect(db.writes).toHaveLength(0);
  });

  it("an edit refused by row security keeps the dialog open and says Not saved", async () => {
    db.refuse.add("ad_providers");
    const user = userEvent.setup();
    renderPage();
    await ready();
    const dialog = await openEdit(user, "Local Partner");

    const name = within(dialog).getByLabelText("Provider Name");
    await user.clear(name);
    await user.type(name, "Partner Renamed");
    await user.click(within(dialog).getByRole("button", { name: /Save/ }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /Not saved: the change was refused/,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(stored("p-partner").name).toBe("Local Partner");
  });

  it("an edit that saves closes the dialog and the card shows the new name", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();
    const dialog = await openEdit(user, "Local Partner");

    const name = within(dialog).getByLabelText("Provider Name");
    await user.clear(name);
    await user.type(name, "Partner Renamed");
    const prio = within(dialog).getByLabelText(/Priority/);
    fireEvent.change(prio, { target: { value: "5" } });
    await user.click(within(dialog).getByRole("button", { name: /Save/ }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByRole("switch", { name: "Active: Partner Renamed" }),
    ).toBeInTheDocument();
    expect(stored("p-partner")).toMatchObject({
      name: "Partner Renamed",
      priority: 5,
      slug: "local_partner",
    });
  });

  it("adding a provider whose slug exists explains the clash in words", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    await user.click(screen.getByRole("button", { name: /Add Provider/ }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Provider Name"),
      "Local Partner",
    );
    await user.click(within(dialog).getByRole("button", { name: /Save/ }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      'A provider with the slug "local_partner" already exists. Edit that one instead.',
    );
    expect(db.tables.ad_providers).toHaveLength(3);
  });
});

describe("Admin Ads → Providers: import", () => {
  async function importJson(
    user: ReturnType<typeof userEvent.setup>,
    json: unknown,
  ) {
    await user.click(screen.getByRole("button", { name: /^Import$/ }));
    const dialog = await screen.findByRole("dialog");
    const box = within(dialog).getByRole("textbox");
    await user.click(box);
    await user.paste(JSON.stringify(json));
    await user.click(within(dialog).getByRole("button", { name: /Import/ }));
    return dialog;
  }

  it("updates a built-in provider in place without making it deletable, and adds new ones", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    await importJson(user, [
      {
        name: "Google AdSense",
        slug: "google_adsense",
        priority: 1,
        is_active: false,
      },
      {
        name: "New Network",
        slug: "new_network",
        priority: 7,
        is_active: true,
      },
    ]);

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(stored("p-adsense")).toMatchObject({
      is_system: true,
      is_active: false,
    });
    const added = db.tables.ad_providers.find((r) => r.slug === "new_network");
    expect(added).toMatchObject({ is_system: false, priority: 7 });
    expect(
      db.writes.some(
        (w) =>
          (w.payload as Row | undefined)?.is_system === false &&
          w.op === "update",
      ),
    ).toBe(false);
    expect(
      await screen.findByRole("switch", { name: "Active: New Network" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Google AdSense" }),
    ).not.toBeInTheDocument();
  });

  it("a partly bad file imports the good items, lists each problem and stays open", async () => {
    const user = userEvent.setup();
    renderPage();
    await ready();

    const dialog = await importJson(user, [
      { name: "Good One", slug: "good_one" },
      null,
      { name: "Bad Type", slug: "bad_type", provider_type: "popunder" },
      { name: "Bad Priority", slug: "bad_priority", priority: "high" },
      { name: "", slug: "x" },
    ]);

    expect(await within(dialog).findByRole("status")).toHaveTextContent(
      "Added: 1 · Updated: 0",
    );
    const problems = within(dialog).getByRole("alert");
    expect(problems).toHaveTextContent("Item 2: not an object");
    expect(problems).toHaveTextContent(
      'Item 3 (Bad Type): unknown type "popunder"',
    );
    expect(problems).toHaveTextContent(
      "Item 4 (Bad Priority): priority must be a whole number",
    );
    expect(problems).toHaveTextContent("Item 5: missing name or slug");
    // The list behind already shows the good one, and imported rows start off
    // unless the file says otherwise.
    // (The dialog hides the page from the accessibility tree, hence hidden.)
    expect(
      await screen.findByRole("switch", {
        name: "Active: Good One",
        hidden: true,
      }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("a refused import reports each item as not saved and adds nothing", async () => {
    db.refuse.add("ad_providers");
    const user = userEvent.setup();
    renderPage();
    await ready();

    const dialog = await importJson(user, [
      { name: "Google AdSense", slug: "google_adsense" },
    ]);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Google AdSense: not saved",
    );
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Added: 0 · Updated: 0",
    );
  });
});

describe("Admin Ads → provider control for all slots", () => {
  it("a failed settings read hides the form instead of offering to overwrite it with Auto", async () => {
    db.fail.set("site_settings:select", { message: "settings offline" });
    renderPage();

    expect(
      await screen.findByText(
        /current provider setting could not be read: settings offline/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Apply to all slots/ }),
    ).toBeDisabled();
    expect(
      screen.queryByLabelText(/Which network may serve/),
    ).not.toBeInTheDocument();
  });

  it("an apply refused by row security says Not saved rather than Saved", async () => {
    db.refuse.add("site_settings");
    const user = userEvent.setup();
    renderPage();

    const select = await screen.findByLabelText(/Which network may serve/);
    expect(select).toHaveValue("adsense_only");
    await user.selectOptions(select, "auto");
    await user.click(
      screen.getByRole("button", { name: /Apply to all slots/ }),
    );

    expect(
      await screen.findByText(
        /Not saved: the site settings row was not changed/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(db.tables.site_settings[0].ad_provider_mode).toBe("adsense_only");
  });

  it("applying saves the chosen mode", async () => {
    const user = userEvent.setup();
    renderPage();

    const select = await screen.findByLabelText(/Which network may serve/);
    await user.selectOptions(select, "off");
    await user.click(
      screen.getByRole("button", { name: /Apply to all slots/ }),
    );

    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(db.tables.site_settings[0]).toMatchObject({
      ad_provider_mode: "off",
      ad_provider_slug: null,
    });
  });
});
