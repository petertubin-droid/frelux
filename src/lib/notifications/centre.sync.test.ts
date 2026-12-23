/**
 * The rules that keep the bell honest once a notice can arrive twice: from
 * the server inbox on every visit, from the live socket, from the page's own
 * message listener, and as a release notice on every load.
 */
import { describe, expect, it } from "vitest";
import {
  DISMISSED_LIMIT,
  addNotification,
  applyServerState,
  clearAll,
  dismissNotification,
  emptyCentre,
  keepOwner,
  markAllRead,
  markRead,
  parseCentre,
  pruneDismissed,
  serialiseCentre,
  sourceIdsOf,
  unreadIdsForHref,
  unreadCount,
  type NotificationInput,
} from "./centre";

const now = new Date("2026-12-22T12:00:00.000Z");
const server = (id: string, over: Partial<NotificationInput> = {}) =>
  ({
    id: `srv:${id}`,
    key: "message:c1",
    category: "message",
    title: "New message from Ada",
    href: "/messages/c1",
    sourceIds: [id],
    owner: "me",
    ...over,
  }) satisfies NotificationInput;

describe("a notice delivered again", () => {
  it("does not come back unread after it was read", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = markRead(c, "srv:r1", now);
    c = addNotification(c, server("r1"), now);
    expect(c.items).toHaveLength(1);
    expect(unreadCount(c)).toBe(0);
  });

  it("a release notice read last visit stays read", () => {
    const release: NotificationInput = {
      id: "release:v2",
      key: "release:v2",
      category: "system",
      title: "New: Plan Studio undo",
    };
    let c = addNotification(emptyCentre(), release, now);
    c = markAllRead(c, now);
    c = addNotification(c, release, now);
    expect(c.items).toHaveLength(1);
    expect(unreadCount(c)).toBe(0);
  });

  it("a dismissed notice stays dismissed, also after a reload", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = dismissNotification(c, "srv:r1", now);
    c = parseCentre(serialiseCentre(c), now);
    c = addNotification(c, server("r1"), now);
    expect(c.items).toHaveLength(0);
  });

  it("Clear all keeps cleared notices from returning", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(
      c,
      { id: "release:v3", key: "release:v3", category: "system", title: "x" },
      now,
    );
    c = clearAll(c, now);
    c = addNotification(c, server("r1"), now);
    c = addNotification(
      c,
      { id: "release:v3", key: "release:v3", category: "system", title: "x" },
      now,
    );
    expect(c.items).toHaveLength(0);
  });

  it("forgets dismissals after the retention window and past the cap", () => {
    const old = new Date(now.getTime() - 91 * 24 * 3600 * 1000).toISOString();
    const many: Record<string, string> = { gone: old };
    for (let i = 0; i < DISMISSED_LIMIT + 20; i += 1) {
      many[`id${i}`] = new Date(now.getTime() - i * 1000).toISOString();
    }
    const kept = pruneDismissed(many, now);
    expect(kept).not.toHaveProperty("gone");
    expect(Object.keys(kept)).toHaveLength(DISMISSED_LIMIT);
    expect(kept).toHaveProperty("id0");
  });
});

describe("one line per conversation", () => {
  it("the page's quick guess and the server row become one line", () => {
    let c = addNotification(
      emptyCentre(),
      {
        key: "message:c1",
        category: "message",
        title: "New message",
        href: "/messages/c1",
      },
      now,
    );
    c = addNotification(c, server("r1"), now);
    expect(c.items).toHaveLength(1);
    expect(c.items[0].title).toBe("New message from Ada");
    expect(c.items[0].sourceIds).toEqual(["r1"]);
  });

  it("the quick guess does not replace the server's better copy", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(
      c,
      { key: "message:c1", category: "message", title: "New message" },
      now,
    );
    expect(c.items).toHaveLength(1);
    expect(c.items[0].title).toBe("New message from Ada");
  });

  it("two replies are one line that reads both rows", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(c, server("r2", { body: "Second" }), now);
    expect(c.items).toHaveLength(1);
    expect(c.items[0].body).toBe("Second");
    expect(sourceIdsOf(c, [c.items[0].id])).toEqual(["r1", "r2"]);
  });
});

describe("what the server says", () => {
  it("read on another device reads it here", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = applyServerState(c, { read: ["r1"] }, now);
    expect(unreadCount(c)).toBe(0);
  });

  it("deleted on another device removes it here", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = applyServerState(c, { gone: ["r1"] }, now);
    expect(c.items).toHaveLength(0);
  });

  it("a line for two rows waits until both are read", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(c, server("r2"), now);
    c = applyServerState(c, { read: ["r1"] }, now);
    expect(unreadCount(c)).toBe(1);
    c = applyServerState(c, { read: ["r2"] }, now);
    expect(unreadCount(c)).toBe(0);
  });

  it("leaves the browser's own notices alone", () => {
    let c = addNotification(
      emptyCentre(),
      { key: "save:1", category: "estimate", title: "Saved" },
      now,
    );
    const before = c;
    c = applyServerState(c, { read: ["r1"], gone: ["r2"] }, now);
    expect(c).toBe(before);
  });
});

describe("one browser, several accounts", () => {
  it("removes another account's notices and keeps the visitor's own", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(
      c,
      { key: "save:1", category: "estimate", title: "Saved to your projects" },
      now,
    );
    c = keepOwner(c, "someone-else");
    expect(c.items.map((i) => i.title)).toEqual(["Saved to your projects"]);
  });

  it("keeps the owner through a reload", () => {
    const c = parseCentre(
      serialiseCentre(addNotification(emptyCentre(), server("r1"), now)),
      now,
    );
    expect(c.items[0].owner).toBe("me");
    expect(c.items[0].sourceIds).toEqual(["r1"]);
  });
});

describe("opening the page a notice points to", () => {
  it("finds the unread lines for that page, trailing slash or not", () => {
    let c = addNotification(emptyCentre(), server("r1"), now);
    c = addNotification(
      c,
      server("r9", { key: "message:c2", href: "/messages/c2" }),
      now,
    );
    expect(unreadIdsForHref(c, "/messages/c1/")).toEqual(["srv:r1"]);
    expect(unreadIdsForHref(c, "/")).toEqual([]);
  });
});

describe("older saved lists", () => {
  it("load without the new fields", () => {
    const c = parseCentre(
      JSON.stringify({
        version: 1,
        items: [
          {
            id: "a",
            key: "a",
            category: "system",
            title: "Hi",
            createdAt: now.toISOString(),
          },
        ],
      }),
      now,
    );
    expect(c.items).toHaveLength(1);
    expect(c.dismissed).toEqual({});
  });
});
