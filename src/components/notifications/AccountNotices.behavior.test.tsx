/**
 * Behavioural tests for account notices: the plan, credit and pause events
 * the database writes to `user_notifications` (migration
 * 20261219180000_account_notices.sql) reaching the visitor's bell.
 *
 * The SQL side is exercised against a real PostgreSQL by
 * supabase/tests/account_notices_test.sql. These tests cover the browser:
 * a notice waiting from while the tab was closed, one arriving live, reading
 * it writing back to the inbox, and every title the database can send having
 * a translation in every site language.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

type Row = Record<string, unknown>;
type Handler = (payload: { new?: Row }) => void;

const db = vi.hoisted(() => ({
  inbox: [] as Row[],
  handlers: [] as Array<{ filter: Record<string, unknown>; handler: Handler }>,
  updates: [] as Array<{ values: Row; filters: Array<[string, unknown]> }>,
  channels: [] as string[],
  deletes: [] as Array<Array<[string, unknown]>>,
}));

vi.mock("@/lib/supabase", () => {
  function query(table: string) {
    const filters: Array<[string, unknown]> = [];
    let update: Row | null = null;
    let removing = false;
    const q = {
      select: () => q,
      eq: (col: string, value: unknown) => {
        filters.push([col, value]);
        return q;
      },
      in: (col: string, values: unknown) => {
        filters.push([col, values]);
        return q;
      },
      is: () => q,
      lte: () => q,
      gt: () => q,
      order: () => q,
      limit: () => q,
      update: (values: Row) => {
        update = values;
        return q;
      },
      delete: () => {
        removing = true;
        return q;
      },
      then: (resolve: (v: unknown) => void) => {
        if (update) db.updates.push({ values: update, filters });
        if (removing) db.deletes.push(filters);
        const data =
          table === "user_notifications" && !update && !removing
            ? db.inbox
            : [];
        return resolve({ data, error: null });
      },
    };
    return q;
  }
  const channel = {
    on(_type: string, filter: Record<string, unknown>, handler: Handler) {
      db.handlers.push({ filter, handler });
      return channel;
    },
    subscribe() {
      return channel;
    },
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      channel: (name: string) => {
        db.channels.push(name);
        return channel;
      },
      removeChannel: () => undefined,
      from: (table: string) => query(table),
    },
  };
});

const auth = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
}));
vi.mock("@/lib/auth", () => ({ useAuthSafe: () => ({ user: auth.user }) }));

import { NotificationBell } from "./NotificationBell";
import { ServerNotificationSync } from "./ServerNotificationSync";
import { NotificationsProvider } from "@/lib/notifications/centre-context";
import type { StorageLike } from "@/lib/notifications/centre";

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

function renderSite() {
  return render(
    <MemoryRouter initialEntries={["/roofing-calculator"]}>
      <NotificationsProvider storage={memoryStorage()}>
        <ServerNotificationSync />
        <NotificationBell />
      </NotificationsProvider>
    </MemoryRouter>,
  );
}

const bell = () => screen.getByRole("button", { name: /^Notifications/ });
const settle = () =>
  act(async () => {
    for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

function notice(over: Row = {}): Row {
  return {
    id: "n1",
    user_id: "me",
    category: "account",
    dedupe_key: "plan:pro monthly:20270119100000",
    title: "Your plan is active",
    body: "Pro Monthly plan, paid through 19 Jan 2027.",
    href: "/profile",
    read_at: null,
    created_at: "2026-12-19T17:00:00.000Z",
    ...over,
  };
}

beforeEach(() => {
  db.inbox = [];
  db.handlers = [];
  db.updates = [];
  db.channels = [];
  db.deletes = [];
  auth.user = { id: "me" };
});
afterEach(() => vi.clearAllMocks());

describe("account notices on the bell", () => {
  it("a plan activated while I was away is waiting when I come back", async () => {
    db.inbox = [notice()];
    renderSite();
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    expect(
      within(panel).getByRole("link", { name: "Your plan is active" }),
    ).toHaveAttribute("href", "/profile");
    expect(
      within(panel).getByText("Pro Monthly plan, paid through 19 Jan 2027."),
    ).toBeInTheDocument();
  });

  it("running out of credits arrives live and links to Credits", async () => {
    renderSite();
    await settle();
    const live = db.handlers.find(
      (h) => h.filter.table === "user_notifications",
    );
    expect(live?.filter).toMatchObject({
      event: "INSERT",
      filter: "user_id=eq.me",
    });
    await act(async () => {
      live?.handler({
        new: notice({
          id: "n2",
          dedupe_key: "credits-empty:t1",
          title: "You have used all your credits",
          body: "Earn or buy credits to keep using the tools that need them.",
          href: "/credits",
        }),
      });
    });
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    expect(
      within(panel).getByRole("link", {
        name: "You have used all your credits",
      }),
    ).toHaveAttribute("href", "/credits");
  });

  it("a replayed notice shows once, not twice", async () => {
    db.inbox = [notice()];
    renderSite();
    await settle();
    const live = db.handlers.find(
      (h) => h.filter.table === "user_notifications",
    );
    await act(async () => live?.handler({ new: notice() }));
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
  });

  it("reading a notice marks the inbox row read for my account only", async () => {
    db.inbox = [
      notice({
        id: "row-77",
        dedupe_key: "pause:p1",
        title: "Your account is temporarily paused",
        body: "Some features are unavailable while recent activity is reviewed.",
        href: "/contact",
      }),
    ];
    renderSite();
    await settle();
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    fireEvent.click(
      within(panel).getByRole("button", {
        name: "Mark as read: Your account is temporarily paused",
      }),
    );
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    const write = db.updates[db.updates.length - 1];
    expect(write?.values).toHaveProperty("read_at");
    expect(write?.filters).toEqual([
      ["user_id", "me"],
      ["id", ["row-77"]],
    ]);
  });

  it("Clear all removes my inbox rows so they do not return on the next visit", async () => {
    db.inbox = [notice()];
    renderSite();
    await settle();
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    fireEvent.click(within(panel).getByRole("button", { name: "Clear all" }));
    await settle();
    // Exactly the rows the panel showed, and only on my account.
    expect(db.deletes[db.deletes.length - 1]).toEqual([
      ["user_id", "me"],
      ["id", ["n1"]],
    ]);
  });

  it("a signed-out visitor opens no inbox subscription", async () => {
    auth.user = null;
    renderSite();
    await settle();
    expect(db.channels).toEqual([]);
    expect(bell()).toHaveAccessibleName("Notifications");
  });
});

describe("account notice wording", () => {
  const migration = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261219180000_account_notices.sql",
    ),
    "utf8",
  );
  // Every literal title the database can send: the third argument of each
  // post_account_notice(...) call when it is a plain string, plus each value
  // assigned to v_title. Arguments are split on top-level commas, outside
  // quotes and parentheses.
  function callArgs(sql: string, from: number): string[] {
    const args: string[] = [];
    let depth = 0;
    let quoted = false;
    let current = "";
    for (let i = from; i < sql.length; i += 1) {
      const ch = sql[i];
      if (ch === "'") quoted = !quoted;
      if (!quoted && ch === "(") depth += 1;
      if (!quoted && ch === ")") {
        if (depth === 0) break;
        depth -= 1;
      }
      if (!quoted && depth === 0 && ch === ",") {
        args.push(current.trim());
        current = "";
      } else current += ch;
    }
    args.push(current.trim());
    return args;
  }
  const titles = new Set<string>();
  for (const m of migration.matchAll(/v_title := '([^']+)'/g)) titles.add(m[1]);
  for (const m of migration.matchAll(
    /PERFORM public\.post_account_notice\(/g,
  )) {
    const title = callArgs(migration, (m.index ?? 0) + m[0].length)[2];
    const literal = /^'([^']+)'$/.exec(title ?? "");
    if (literal) titles.add(literal[1]);
  }

  it("finds every title the database can send", () => {
    expect([...titles].sort()).toEqual(
      [
        "Credits added to your account",
        "Credits removed from your account",
        "Some features on your account are restricted",
        "You have used all your credits",
        "Your account is active again",
        "Your account is temporarily paused",
        "Your plan has ended",
        "Your plan is active",
        "Your plan was renewed",
      ].sort(),
    );
  });

  const dir = join(process.cwd(), "src/lib/i18n/locales");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`every title reads in ${file.replace(".json", "")}`, () => {
      const strings = JSON.parse(readFileSync(join(dir, file), "utf8"));
      for (const title of titles) {
        expect(typeof strings[title], `${file}: ${title}`).toBe("string");
        expect(strings[title].trim(), `${file}: ${title}`).not.toBe("");
      }
    });
  }
});
