/**
 * The bell and the server inbox staying in step, driven the way a visitor
 * uses it: through the bell, the panel and the router, with a stand-in
 * Supabase that keeps real rows and answers the queries the app sends.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";

type Row = Record<string, unknown> & { id: string };
type Handler = (payload: { new?: Row }) => void;

const db = vi.hoisted(() => ({
  rows: [] as Row[],
  releases: [] as Row[],
  prefs: null as Row | null,
  handlers: [] as Array<{ event: string; handler: Handler }>,
  writes: [] as Array<{ kind: "update" | "delete"; ids: unknown }>,
  selects: 0,
}));

vi.mock("@/lib/supabase", () => {
  function query(table: string) {
    const eq: Array<[string, unknown]> = [];
    let inIds: string[] | null = null;
    let unreadOnly = false;
    let update: Record<string, unknown> | null = null;
    let removing = false;
    const q = {
      select: () => q,
      eq: (col: string, value: unknown) => (eq.push([col, value]), q),
      in: (_col: string, ids: string[]) => ((inIds = ids), q),
      is: () => ((unreadOnly = true), q),
      lte: () => q,
      gt: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: () =>
        Promise.resolve({
          data: table === "notification_preferences" ? db.prefs : null,
          error: null,
        }),
      update: (values: Record<string, unknown>) => ((update = values), q),
      delete: () => ((removing = true), q),
      then: (resolve: (v: unknown) => void) => {
        if (table === "release_notices") {
          return resolve({ data: db.releases, error: null });
        }
        const user = eq.find(([c]) => c === "user_id")?.[1];
        const mine = db.rows.filter(
          (r) =>
            r.user_id === user &&
            (!inIds || inIds.includes(r.id)) &&
            (!eq.some(([c]) => c === "id") ||
              eq.some(([c, v]) => c === "id" && v === r.id)),
        );
        if (update) {
          db.writes.push({ kind: "update", ids: inIds ?? eq });
          for (const r of mine) Object.assign(r, update);
          return resolve({ data: null, error: null });
        }
        if (removing) {
          db.writes.push({ kind: "delete", ids: inIds });
          db.rows = db.rows.filter((r) => !mine.includes(r));
          return resolve({ data: null, error: null });
        }
        db.selects += 1;
        const data = mine
          .filter((r) => !unreadOnly || !r.read_at)
          .sort((a, b) =>
            String(b.created_at).localeCompare(String(a.created_at)),
          )
          .map((r) => ({ ...r }));
        return resolve({ data, error: null });
      },
    };
    return q;
  }
  const channel = {
    on(_t: string, filter: { event: string }, handler: Handler) {
      db.handlers.push({ event: filter.event, handler });
      return channel;
    },
    subscribe: () => channel,
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      channel: () => channel,
      removeChannel: () => undefined,
      from: (table: string) => query(table),
    },
  };
});

const auth = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
  loading: false,
}));
vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => ({ user: auth.user, loading: auth.loading }),
}));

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

let go: (path: string) => void = () => undefined;
function Nav() {
  const navigate = useNavigate();
  go = navigate;
  return null;
}

function site(storage: StorageLike, path = "/") {
  return (
    <MemoryRouter initialEntries={[path]}>
      <NotificationsProvider storage={storage}>
        <Nav />
        <ServerNotificationSync />
        <NotificationBell />
      </NotificationsProvider>
    </MemoryRouter>
  );
}

const bell = () => screen.getByRole("button", { name: /^Notifications/ });
const panel = () => screen.getByRole("dialog", { name: "Notifications" });
const settle = () =>
  act(async () => {
    for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
const live = (event: string) => {
  const found = db.handlers.filter((h) => h.event === event);
  return found[found.length - 1].handler;
};

function message(id: string, over: Partial<Row> = {}): Row {
  return {
    id,
    user_id: "me",
    category: "message",
    dedupe_key: `pro-msg:${id}`,
    title: "New message from Ada",
    body: "Can you price the roof?",
    href: "/messages/c1",
    read_at: null,
    created_at: "2026-12-22T10:00:00.000Z",
    ...over,
  };
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  db.rows = [];
  db.releases = [];
  db.prefs = null;
  db.handlers = [];
  db.writes = [];
  db.selects = 0;
  auth.user = { id: "me" };
  auth.loading = false;
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  setVisibility("visible");
});

describe("messages", () => {
  it("two replies in one conversation are one line, and reading it reads both", async () => {
    db.rows = [
      message("m1"),
      message("m2", {
        body: "And the gutters?",
        created_at: "2026-12-22T10:05:00.000Z",
      }),
    ];
    render(site(memoryStorage()));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    expect(within(panel()).getByText("And the gutters?")).toBeInTheDocument();
    fireEvent.click(
      within(panel()).getByRole("button", {
        name: "Mark as read: New message from Ada",
      }),
    );
    await settle();
    expect(db.rows.every((r) => r.read_at)).toBe(true);
  });

  it("opening the conversation reads its notice", async () => {
    db.rows = [message("m1")];
    render(site(memoryStorage()));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    await act(async () => go("/messages/c1"));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    expect(db.rows[0].read_at).toBeTruthy();
  });

  it("a reply to the conversation on screen is not announced", async () => {
    render(site(memoryStorage(), "/messages/c1"));
    await settle();
    db.rows.push(message("m3"));
    await act(async () => live("INSERT")({ new: message("m3") }));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    expect(db.rows[0].read_at).toBeTruthy();
  });
});

describe("several devices", () => {
  it("a notice read on my phone goes read here live", async () => {
    db.rows = [message("m1")];
    render(site(memoryStorage()));
    await settle();
    await act(async () =>
      live("UPDATE")({
        new: message("m1", { read_at: "2026-12-22T11:00:00Z" }),
      }),
    );
    expect(bell()).toHaveAccessibleName("Notifications");
  });

  it("coming back to the tab catches up on what the socket missed", async () => {
    db.rows = [message("m1"), message("m2", { href: "/messages/c2" })];
    render(site(memoryStorage()));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (2 Unread)");
    // Read on one device and deleted on another while this laptop slept.
    db.rows[0].read_at = "2026-12-22T11:00:00Z";
    db.rows.splice(1, 1);
    setVisibility("hidden");
    vi.setSystemTime(Date.now() + 60_000);
    await act(async () => setVisibility("visible"));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    fireEvent.click(bell());
    expect(within(panel()).getAllByRole("listitem")).toHaveLength(1);
  });

  it("does not refetch every time the tab flickers", async () => {
    render(site(memoryStorage()));
    await settle();
    const before = db.selects;
    await act(async () => setVisibility("visible"));
    await settle();
    expect(db.selects).toBe(before);
  });
});

describe("cleared and read stay that way", () => {
  it("a dismissed notice does not return even if the server delete failed", async () => {
    const storage = memoryStorage();
    db.rows = [message("m1")];
    const first = render(site(storage));
    await settle();
    fireEvent.click(bell());
    // The delete never reaches the server.
    const keep = [...db.rows];
    fireEvent.click(
      within(panel()).getByRole("button", {
        name: "Dismiss notification: New message from Ada",
      }),
    );
    await settle();
    db.rows = keep;
    first.unmount();
    render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
  });

  it("a release notice read last visit is not unread again", async () => {
    const storage = memoryStorage();
    db.releases = [
      {
        id: "rel1",
        notice_key: "plan-studio-undo",
        title: "Undo in Plan Studio",
        body: "Every edit can now be undone.",
        published_at: "2026-12-20T00:00:00.000Z",
      },
    ];
    const first = render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    fireEvent.click(
      within(panel()).getByRole("button", { name: "Mark all as read" }),
    );
    await settle();
    first.unmount();
    render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
  });

  it("site notices follow the admin's bell switch and my price/feature settings", async () => {
    db.prefs = { id: "p", price_update_notify: false, feature_release_notify: true };
    db.releases = [
      { id: "r1", notice_key: "price:a:2026-12-24", title: "3 prices changed today", body: "", category: "price", href: "/material-prices", published_at: "2026-12-24T08:00:00.000Z" },
      { id: "r2", notice_key: "feature:x", title: "New: Fence calculator", body: "", category: "feature", href: "/fence-calculator", show_in_bell: true, published_at: "2026-12-24T07:00:00.000Z" },
      { id: "r3", notice_key: "banner-only", title: "Banner only", body: "", category: "announcement", show_in_bell: false, published_at: "2026-12-24T06:00:00.000Z" },
    ];
    render(site(memoryStorage()));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    expect(within(panel()).getByText("New: Fence calculator")).toBeInTheDocument();
    expect(within(panel()).queryByText("3 prices changed today")).not.toBeInTheDocument();
    expect(within(panel()).queryByText("Banner only")).not.toBeInTheDocument();
  });

  it("a notice an admin publishes in this browser reaches the bell at once", async () => {
    render(site(memoryStorage()));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    db.releases = [
      { id: "r9", notice_key: null, title: "Maintenance tonight", body: "Back by 2am.", category: "announcement", published_at: "2026-12-24T09:00:00.000Z" },
    ];
    act(() => {
      window.dispatchEvent(new Event("frelux:site-notices-changed"));
    });
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
  });

  it("Mark all as read only touches the rows the bell showed", async () => {
    db.rows = [message("m1")];
    render(site(memoryStorage()));
    await settle();
    fireEvent.click(bell());
    fireEvent.click(
      within(panel()).getByRole("button", { name: "Mark all as read" }),
    );
    await settle();
    expect(db.writes[db.writes.length - 1]).toEqual({
      kind: "update",
      ids: ["m1"],
    });
  });
});

describe("one browser, two accounts", () => {
  it("the next person to sign in does not see my notices", async () => {
    const storage = memoryStorage();
    db.rows = [message("m1")];
    const first = render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    first.unmount();
    auth.user = { id: "them" };
    render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications");
    expect(storage.getItem("frelux:notifications")).not.toContain("Ada");
  });

  it("waits for sign-in to settle before clearing anything", async () => {
    const storage = memoryStorage();
    db.rows = [message("m1")];
    const first = render(site(storage));
    await settle();
    first.unmount();
    // A fresh load starts signed out for a moment.
    auth.user = null;
    auth.loading = true;
    render(site(storage));
    await settle();
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
  });
});

describe("the panel", () => {
  it("Unread hides what I have read, and the settings link is there", async () => {
    db.rows = [
      message("m1"),
      message("m2", { href: "/messages/c2", title: "New message from Bo" }),
    ];
    render(site(memoryStorage()));
    await settle();
    fireEvent.click(bell());
    fireEvent.click(
      within(panel()).getByRole("button", {
        name: "Mark as read: New message from Bo",
      }),
    );
    const unread = within(panel()).getByRole("button", { name: /^Unread/ });
    fireEvent.click(unread);
    expect(unread).toHaveAttribute("aria-pressed", "true");
    expect(within(panel()).queryByText("New message from Bo")).toBeNull();
    expect(
      within(panel()).getByText("New message from Ada"),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByRole("link", { name: "Notification settings" }),
    ).toHaveAttribute("href", "/settings/preferences#notifications");
  });
});
