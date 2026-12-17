/**
 * What the notification centre promises.
 *
 * Every case here is a rule a visitor would notice if it broke: the bell counts
 * what is actually waiting, saving twice does not shout twice, a switched-off
 * category is quiet in both the list and the badge, the list cannot grow without
 * limit, and a storage value that is corrupt, stale or edited by hand still
 * opens into a working centre.
 */
import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_LIMIT,
  NOTIFICATION_MAX_AGE_MS,
  NOTIFICATION_STORAGE_KEY,
  addNotification,
  clearAll,
  defaultPrefs,
  dismissNotification,
  emptyCentre,
  loadCentre,
  markAllRead,
  markRead,
  parseCentre,
  pruneCentre,
  safeHref,
  saveCentre,
  serialiseCentre,
  setCategoryEnabled,
  setDesktopAlerts,
  unreadCount,
  visibleItems,
  type NotificationCentre,
  type StorageLike,
} from "./centre";

const NOW = new Date("2026-12-17T10:00:00.000Z");

const estimate = (over: Partial<Parameters<typeof addNotification>[1]> = {}) => ({
  category: "estimate" as const,
  title: "Estimate saved",
  body: "Concrete takeoff saved to your project.",
  href: "/estimates",
  ...over,
});

function withOne(centre = emptyCentre()): NotificationCentre {
  return addNotification(centre, estimate({ id: "n1", key: "estimate-1" }), NOW);
}

function memoryStorage(initial: string | null = null): StorageLike & {
  value: string | null;
} {
  return {
    value: initial,
    getItem: (key: string) => (key === NOTIFICATION_STORAGE_KEY ? initial : null),
    setItem: (_key: string, value: string) => {
      (memoryStorage as unknown as { last?: string }).last = value;
    },
  };
}

describe("adding a notification", () => {
  it("puts the newest first and leaves it unread", () => {
    let centre = withOne();
    centre = addNotification(
      centre,
      estimate({ id: "n2", key: "estimate-2", title: "Second" }),
      new Date(NOW.getTime() + 1000),
    );
    expect(visibleItems(centre).map((item) => item.title)).toEqual([
      "Second",
      "Estimate saved",
    ]);
    expect(unreadCount(centre)).toBe(2);
  });

  it("refuses a notification with no title rather than showing a blank row", () => {
    const centre = addNotification(emptyCentre(), estimate({ title: "   " }), NOW);
    expect(centre.items).toHaveLength(0);
  });

  it("refuses a category it does not know", () => {
    const centre = addNotification(
      emptyCentre(),
      { category: "spam" as never, title: "Buy now" },
      NOW,
    );
    expect(centre.items).toHaveLength(0);
  });

  it("replaces an unread notification with the same key instead of stacking it", () => {
    let centre = withOne();
    centre = addNotification(
      centre,
      estimate({ key: "estimate-1", body: "Saved again, two minutes later." }),
      new Date(NOW.getTime() + 120000),
    );
    expect(centre.items).toHaveLength(1);
    expect(centre.items[0].id).toBe("n1");
    expect(centre.items[0].body).toBe("Saved again, two minutes later.");
    expect(centre.items[0].createdAt).toBe("2026-12-17T10:02:00.000Z");
  });

  it("adds a new notification once the first has been read", () => {
    let centre = withOne();
    centre = markRead(centre, "n1", NOW);
    centre = addNotification(
      centre,
      estimate({ key: "estimate-1", title: "Estimate saved again" }),
      new Date(NOW.getTime() + 60000),
    );
    expect(centre.items).toHaveLength(2);
    expect(unreadCount(centre)).toBe(1);
  });

  it("keeps the list capped at the limit, dropping the oldest", () => {
    let centre = emptyCentre();
    for (let index = 0; index < NOTIFICATION_LIMIT + 15; index += 1) {
      centre = addNotification(
        centre,
        estimate({ id: `n${index}`, key: `k${index}`, title: `Item ${index}` }),
        new Date(NOW.getTime() + index * 1000),
      );
    }
    expect(centre.items).toHaveLength(NOTIFICATION_LIMIT);
    expect(centre.items[0].title).toBe(`Item ${NOTIFICATION_LIMIT + 14}`);
  });

  it("ages out anything past the retention window", () => {
    const old = new Date(NOW.getTime() - NOTIFICATION_MAX_AGE_MS - 1000);
    const items = [
      {
        id: "old",
        key: "old",
        category: "system" as const,
        title: "Ancient",
        createdAt: old.toISOString(),
        readAt: null,
      },
      {
        id: "new",
        key: "new",
        category: "system" as const,
        title: "Fresh",
        createdAt: NOW.toISOString(),
        readAt: null,
      },
    ];
    expect(pruneCentre(items, NOW).map((item) => item.id)).toEqual(["new"]);
  });
});

describe("reading and clearing", () => {
  it("marks one read and leaves the rest alone", () => {
    let centre = addNotification(
      withOne(),
      estimate({ id: "n2", key: "k2", title: "Second" }),
      new Date(NOW.getTime() + 1000),
    );
    centre = markRead(centre, "n1", NOW);
    expect(centre.items.find((item) => item.id === "n1")?.readAt).toBe(
      NOW.toISOString(),
    );
    expect(unreadCount(centre)).toBe(1);
  });

  it("marking an already read notification does not move its timestamp", () => {
    let centre = markRead(withOne(), "n1", NOW);
    const first = centre.items[0].readAt;
    centre = markRead(centre, "n1", new Date(NOW.getTime() + 5000));
    expect(centre.items[0].readAt).toBe(first);
  });

  it("marks everything visible read in one go", () => {
    let centre = addNotification(
      withOne(),
      estimate({ id: "n2", key: "k2", title: "Second" }),
      new Date(NOW.getTime() + 1000),
    );
    centre = markAllRead(centre, NOW);
    expect(unreadCount(centre)).toBe(0);
    expect(centre.items.every((item) => item.readAt === NOW.toISOString())).toBe(
      true,
    );
  });

  it("leaves a switched-off category unread when marking all read", () => {
    let centre = withOne();
    centre = addNotification(
      centre,
      { category: "marketplace", title: "New enquiry", id: "m1", key: "m1" },
      NOW,
    );
    centre = setCategoryEnabled(centre, "marketplace", false);
    centre = markAllRead(centre, NOW);
    expect(centre.items.find((item) => item.id === "m1")?.readAt).toBeNull();
  });

  it("dismisses one and clears them all", () => {
    let centre = addNotification(
      withOne(),
      estimate({ id: "n2", key: "k2", title: "Second" }),
      new Date(NOW.getTime() + 1000),
    );
    centre = dismissNotification(centre, "n1");
    expect(centre.items.map((item) => item.id)).toEqual(["n2"]);
    centre = clearAll(centre);
    expect(centre.items).toHaveLength(0);
    expect(unreadCount(centre)).toBe(0);
  });

  it("returns the same object when nothing changed, so renders can skip", () => {
    const centre = withOne();
    expect(markRead(centre, "missing", NOW)).toBe(centre);
    expect(dismissNotification(centre, "missing")).toBe(centre);
    expect(clearAll(emptyCentre()).items).toHaveLength(0);
    expect(markAllRead(centre, NOW)).not.toBe(centre);
  });
});

describe("preferences", () => {
  it("starts with every category on and desktop alerts off", () => {
    const prefs = defaultPrefs();
    expect(prefs.desktopAlerts).toBe(false);
    expect(Object.values(prefs.categories).every(Boolean)).toBe(true);
  });

  it("hides a switched-off category from the list and the badge, keeping it stored", () => {
    let centre = addNotification(
      emptyCentre(),
      { category: "marketplace", title: "New enquiry", id: "m1", key: "m1" },
      NOW,
    );
    expect(unreadCount(centre)).toBe(1);
    centre = setCategoryEnabled(centre, "marketplace", false);
    expect(visibleItems(centre)).toHaveLength(0);
    expect(unreadCount(centre)).toBe(0);
    expect(centre.items).toHaveLength(1);
  });

  it("brings the history back when the category is switched on again", () => {
    let centre = addNotification(
      emptyCentre(),
      { category: "message", title: "New reply", id: "m1", key: "m1" },
      NOW,
    );
    centre = setCategoryEnabled(centre, "message", false);
    centre = setCategoryEnabled(centre, "message", true);
    expect(visibleItems(centre)).toHaveLength(1);
    expect(unreadCount(centre)).toBe(1);
  });

  it("remembers the desktop alert choice", () => {
    const centre = setDesktopAlerts(emptyCentre(), true);
    expect(centre.prefs.desktopAlerts).toBe(true);
    expect(setDesktopAlerts(centre, true)).toBe(centre);
  });
});

describe("links", () => {
  it("keeps an internal path and drops anything else", () => {
    expect(safeHref("/estimates")).toBe("/estimates");
    expect(safeHref("  /plans/12  ")).toBe("/plans/12");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("//evil.example")).toBeUndefined();
    expect(safeHref("https://evil.example")).toBeUndefined();
    expect(safeHref("/bad path")).toBeUndefined();
    expect(safeHref(undefined)).toBeUndefined();
  });

  it("never stores a hostile href read back from storage", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        {
          id: "x",
          key: "x",
          category: "system",
          title: "Click me",
          href: "javascript:alert(1)",
          createdAt: NOW.toISOString(),
        },
      ],
    });
    const centre = parseCentre(raw, NOW);
    expect(centre.items[0].href).toBeUndefined();
  });
});

describe("storage", () => {
  it("round trips a centre through storage", () => {
    const centre = setDesktopAlerts(withOne(), true);
    const raw = serialiseCentre(centre);
    const restored = parseCentre(raw, NOW);
    expect(restored.items).toHaveLength(1);
    expect(restored.items[0].title).toBe("Estimate saved");
    expect(restored.prefs.desktopAlerts).toBe(true);
  });

  it("opens empty for missing, broken or hostile values", () => {
    expect(parseCentre(null, NOW).items).toHaveLength(0);
    expect(parseCentre("", NOW).items).toHaveLength(0);
    expect(parseCentre("{not json", NOW).items).toHaveLength(0);
    expect(parseCentre("[1,2,3]", NOW).items).toHaveLength(0);
    expect(parseCentre('"a string"', NOW).items).toHaveLength(0);
  });

  it("keeps the good items when one entry is malformed", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        { id: "good", key: "good", category: "system", title: "Fine", createdAt: NOW.toISOString() },
        { id: "bad", category: "system" },
        { id: "alsobad", title: "No category", createdAt: NOW.toISOString() },
        null,
      ],
    });
    const centre = parseCentre(raw, NOW);
    expect(centre.items.map((item) => item.id)).toEqual(["good"]);
  });

  it("gives two items with the same id distinct ids so the list stays keyed", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        { id: "same", key: "a", category: "system", title: "One", createdAt: NOW.toISOString() },
        { id: "same", key: "b", category: "system", title: "Two", createdAt: NOW.toISOString() },
      ],
    });
    const ids = parseCentre(raw, NOW).items.map((item) => item.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("restores a preference it does not recognise as its default", () => {
    const raw = JSON.stringify({
      version: 1,
      items: [],
      prefs: { categories: { estimate: false, nonsense: true }, desktopAlerts: "yes" },
    });
    const prefs = parseCentre(raw, NOW).prefs;
    expect(prefs.categories.estimate).toBe(false);
    expect(prefs.categories.message).toBe(true);
    expect(prefs.desktopAlerts).toBe(false);
  });

  it("survives storage that throws on read or write", () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadCentre(throwing, NOW).items).toHaveLength(0);
    expect(saveCentre(throwing, withOne())).toBe(false);
    expect(loadCentre(null, NOW).items).toHaveLength(0);
    expect(saveCentre(null, withOne())).toBe(false);
  });

  it("reports a successful save", () => {
    const storage = memoryStorage();
    expect(saveCentre(storage, withOne())).toBe(true);
    expect(loadCentre(storage, NOW).items).toHaveLength(0);
  });
});
