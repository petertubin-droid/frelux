/**
 * The notification centre: everything a visitor is told, kept in one place.
 *
 * The site already speaks to people in three separate ways and none of them
 * remembers anything. A toast says "saved" and disappears. A desktop alert
 * fires while the tab is hidden and is gone the moment it is dismissed. A push
 * subscription rings a phone the visitor may not be holding. Close the laptop
 * and there is no record that any of it happened.
 *
 * This module is the record. It is a plain document in and document out step,
 * with no React and no browser at the top level, so the same arithmetic runs in
 * the panel, in the header badge, in a background tab and in the tests:
 *
 *   - an item is a notification, identified by an id, carrying a category, a
 *     title and at most a short body, an internal link and a timestamp;
 *   - a caller may give a stable `key`, and a second notification with the same
 *     key replaces the first while the first is still unread. Saving three
 *     estimates in a row says "saved" once, not three times;
 *   - the list is capped and aged out, so a browser that has been open for a
 *     year does not carry a megabyte of history;
 *   - a category the visitor has switched off keeps its history but is not
 *     shown and does not badge the bell, because a switch that still counts is
 *     not a switch.
 *
 * Storage is localStorage, per browser, exactly like the display and language
 * preferences beside it. Nothing here is sent anywhere and nothing here invents
 * a fact: a notification exists because a page said so.
 */

export const NOTIFICATION_STORAGE_KEY = "frelux:notifications";
export const NOTIFICATION_STORAGE_VERSION = 1;
/** How many notifications are kept. The oldest fall off the end. */
export const NOTIFICATION_LIMIT = 100;
/** How long a notification is worth keeping at all. */
export const NOTIFICATION_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

export type NotificationCategory =
  "estimate" | "message" | "marketplace" | "account" | "system";

export const NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  "estimate",
  "message",
  "marketplace",
  "account",
  "system",
];

export interface AppNotification {
  id: string;
  /** Stable identity for replacement: a second unread with this key wins. */
  key: string;
  category: NotificationCategory;
  title: string;
  body?: string;
  /** An internal path, never an absolute or script URL. */
  href?: string;
  /** ISO 8601, always written by the caller or by `now`. */
  createdAt: string;
  /** ISO 8601 when read. Absent or null means unread. */
  readAt?: string | null;
}

export interface NotificationPrefs {
  categories: Record<NotificationCategory, boolean>;
  /** Whether the site may raise the browser's own alert for new messages. */
  desktopAlerts: boolean;
}

export interface NotificationCentre {
  version: number;
  items: AppNotification[];
  prefs: NotificationPrefs;
}

export interface NotificationInput {
  id?: string;
  key?: string;
  category: NotificationCategory;
  title: string;
  body?: string;
  href?: string;
  createdAt?: string;
}

export const isNotificationCategory = (
  value: unknown,
): value is NotificationCategory =>
  typeof value === "string" &&
  (NOTIFICATION_CATEGORIES as readonly string[]).includes(value);

export function defaultPrefs(): NotificationPrefs {
  return {
    categories: {
      estimate: true,
      message: true,
      marketplace: true,
      account: true,
      system: true,
    },
    desktopAlerts: false,
  };
}

export function emptyCentre(): NotificationCentre {
  return {
    version: NOTIFICATION_STORAGE_VERSION,
    items: [],
    prefs: defaultPrefs(),
  };
}

const iso = (value: Date | string | number): string | null => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/**
 * An internal path, or nothing at all.
 *
 * A notification is written by application code, but it can also come back out
 * of localStorage, which a person can edit and an extension can rewrite. A
 * `javascript:` href that survived the round trip would be a link the site
 * itself rendered and offered to the visitor, so the scheme is checked here
 * rather than trusted.
 */
export function safeHref(href: unknown): string | undefined {
  if (typeof href !== "string") return undefined;
  const trimmed = href.trim();
  if (!trimmed.startsWith("/")) return undefined;
  if (trimmed.startsWith("//")) return undefined;
  if (trimmed.includes(" ")) return undefined;
  for (const character of trimmed) {
    const code = character.codePointAt(0) ?? 0;
    if (code <= 0x1f || code === 0x7f) return undefined;
  }
  return trimmed;
}

function normaliseItem(
  input: NotificationInput,
  index: number,
  now: Date,
): AppNotification | null {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) return null;
  if (!isNotificationCategory(input.category)) return null;
  const createdAt = iso(input.createdAt ?? now);
  if (!createdAt) return null;
  const id =
    typeof input.id === "string" && input.id.trim()
      ? input.id.trim()
      : `${createdAt}-${index}-${title.slice(0, 24)}`;
  const key =
    typeof input.key === "string" && input.key.trim() ? input.key.trim() : id;
  const body =
    typeof input.body === "string" && input.body.trim()
      ? input.body.trim()
      : undefined;
  const href = safeHref(input.href);
  return {
    id,
    key,
    category: input.category,
    title,
    ...(body ? { body } : {}),
    ...(href ? { href } : {}),
    createdAt,
    readAt: null,
  };
}

/** Oldest fall off the end, and nothing older than the retention window stays. */
export function pruneCentre(
  items: readonly AppNotification[],
  now: Date = new Date(),
): AppNotification[] {
  const cutoff = now.getTime() - NOTIFICATION_MAX_AGE_MS;
  const fresh = items.filter((item) => {
    const at = new Date(item.createdAt).getTime();
    return Number.isFinite(at) && at >= cutoff;
  });
  return fresh.slice(0, NOTIFICATION_LIMIT);
}

/**
 * Add one notification.
 *
 * A caller that passes the same `key` twice while the first is still unread is
 * saying the same thing again, so the newer one replaces it in place: the
 * wording, body and link update and the timestamp moves, but the list does not
 * grow. Once it has been read, the next one is a new notification, because the
 * visitor has already dealt with the first.
 */
export function addNotification(
  centre: NotificationCentre,
  input: NotificationInput,
  now: Date = new Date(),
): NotificationCentre {
  const item = normaliseItem(input, centre.items.length, now);
  if (!item) return centre;
  const existing = centre.items.findIndex(
    (entry) => entry.key === item.key && !entry.readAt,
  );
  const items =
    existing >= 0
      ? centre.items.map((entry, index) =>
          index === existing
            ? { ...item, id: entry.id, createdAt: item.createdAt }
            : entry,
        )
      : [item, ...centre.items];
  return { ...centre, items: pruneCentre(items, now) };
}

export function markRead(
  centre: NotificationCentre,
  id: string,
  now: Date = new Date(),
): NotificationCentre {
  const at = iso(now);
  if (!at) return centre;
  let changed = false;
  const items = centre.items.map((item) => {
    if (item.id !== id || item.readAt) return item;
    changed = true;
    return { ...item, readAt: at };
  });
  return changed ? { ...centre, items } : centre;
}

export function markAllRead(
  centre: NotificationCentre,
  now: Date = new Date(),
): NotificationCentre {
  const at = iso(now);
  if (!at) return centre;
  const pending = visibleItems(centre).filter((item) => !item.readAt);
  if (pending.length === 0) return centre;
  const ids = new Set(pending.map((item) => item.id));
  return {
    ...centre,
    items: centre.items.map((item) =>
      ids.has(item.id) ? { ...item, readAt: at } : item,
    ),
  };
}

export function dismissNotification(
  centre: NotificationCentre,
  id: string,
): NotificationCentre {
  const items = centre.items.filter((item) => item.id !== id);
  return items.length === centre.items.length ? centre : { ...centre, items };
}

/**
 * Clear what the visitor can see.
 *
 * A category that is switched off keeps its history until it is switched back
 * on, so "Clear all" in the panel clears the categories the panel is showing and
 * leaves the hidden ones alone. Clearing them too would delete history the
 * visitor could not see at the moment they pressed the button.
 */
export function clearAll(centre: NotificationCentre): NotificationCentre {
  const items = centre.items.filter(
    (item) => centre.prefs.categories[item.category] === false,
  );
  return items.length === centre.items.length ? centre : { ...centre, items };
}

export function setCategoryEnabled(
  centre: NotificationCentre,
  category: NotificationCategory,
  enabled: boolean,
): NotificationCentre {
  if (!isNotificationCategory(category)) return centre;
  if (centre.prefs.categories[category] === enabled) return centre;
  return {
    ...centre,
    prefs: {
      ...centre.prefs,
      categories: { ...centre.prefs.categories, [category]: enabled },
    },
  };
}

export function setDesktopAlerts(
  centre: NotificationCentre,
  enabled: boolean,
): NotificationCentre {
  if (centre.prefs.desktopAlerts === enabled) return centre;
  return { ...centre, prefs: { ...centre.prefs, desktopAlerts: enabled } };
}

/** Newest first, switched-off categories left out. */
export function visibleItems(centre: NotificationCentre): AppNotification[] {
  return centre.items
    .filter((item) => centre.prefs.categories[item.category] !== false)
    .slice()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

/** What the bell badges: unread, and in a category the visitor still wants. */
export function unreadCount(centre: NotificationCentre): number {
  return visibleItems(centre).filter((item) => !item.readAt).length;
}

function parsePrefs(raw: unknown): NotificationPrefs {
  const prefs = defaultPrefs();
  if (!raw || typeof raw !== "object") return prefs;
  const source = raw as {
    categories?: unknown;
    desktopAlerts?: unknown;
  };
  if (source.categories && typeof source.categories === "object") {
    for (const category of NOTIFICATION_CATEGORIES) {
      const value = (source.categories as Record<string, unknown>)[category];
      if (typeof value === "boolean") prefs.categories[category] = value;
    }
  }
  if (typeof source.desktopAlerts === "boolean") {
    prefs.desktopAlerts = source.desktopAlerts;
  }
  return prefs;
}

function parseItem(raw: unknown): AppNotification | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const title = typeof source.title === "string" ? source.title.trim() : "";
  const createdAt =
    typeof source.createdAt === "string" ? iso(source.createdAt) : null;
  if (!title || !createdAt) return null;
  if (!isNotificationCategory(source.category)) return null;
  const id =
    typeof source.id === "string" && source.id.trim()
      ? source.id.trim()
      : `${createdAt}-${title.slice(0, 24)}`;
  const key =
    typeof source.key === "string" && source.key.trim()
      ? source.key.trim()
      : id;
  const body =
    typeof source.body === "string" && source.body.trim()
      ? source.body.trim()
      : undefined;
  const href = safeHref(source.href);
  const readAt = typeof source.readAt === "string" ? iso(source.readAt) : null;
  return {
    id,
    key,
    category: source.category,
    title,
    ...(body ? { body } : {}),
    ...(href ? { href } : {}),
    createdAt,
    readAt: readAt ?? null,
  };
}

/**
 * Read whatever is in storage, without trusting it.
 *
 * The value can be missing, truncated, written by an older version of this
 * module, or edited by hand. Every case ends in a usable centre: a stored
 * document that cannot be understood is an empty one, never a crash and never a
 * half-read list. Items are re-validated one at a time, so one bad entry costs
 * that entry and not the history around it.
 */
export function parseCentre(
  raw: string | null | undefined,
  now: Date = new Date(),
): NotificationCentre {
  if (typeof raw !== "string" || raw.trim() === "") return emptyCentre();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyCentre();
  }
  if (!parsed || typeof parsed !== "object") return emptyCentre();
  const source = parsed as Record<string, unknown>;
  const version = Number(source.version);
  const itemsRaw = Array.isArray(source.items) ? source.items : [];
  const seen = new Set<string>();
  const items: AppNotification[] = [];
  for (const entry of itemsRaw) {
    const item = parseItem(entry);
    if (!item) continue;
    // Two items cannot share an id: the list is keyed by it in the panel.
    const id = seen.has(item.id) ? `${item.id}-${items.length}` : item.id;
    seen.add(id);
    items.push({ ...item, id });
  }
  return {
    version:
      Number.isFinite(version) && version > 0
        ? version
        : NOTIFICATION_STORAGE_VERSION,
    items: pruneCentre(items, now),
    prefs: parsePrefs(source.prefs),
  };
}

export function serialiseCentre(centre: NotificationCentre): string {
  return JSON.stringify({
    version: NOTIFICATION_STORAGE_VERSION,
    items: centre.items,
    prefs: centre.prefs,
  });
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Storage that is missing, blocked or full is not an error the visitor sees. */
export function loadCentre(
  storage: StorageLike | null | undefined,
  now: Date = new Date(),
): NotificationCentre {
  if (!storage) return emptyCentre();
  try {
    return parseCentre(storage.getItem(NOTIFICATION_STORAGE_KEY), now);
  } catch {
    return emptyCentre();
  }
}

export function saveCentre(
  storage: StorageLike | null | undefined,
  centre: NotificationCentre,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(NOTIFICATION_STORAGE_KEY, serialiseCentre(centre));
    return true;
  } catch {
    return false;
  }
}
