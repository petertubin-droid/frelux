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
  /**
   * The server inbox rows (`user_notifications.id`) this line stands for. Two
   * messages in one conversation are one line here but two rows there, so
   * reading the line has to read both rows, or one comes back next visit.
   */
  sourceIds?: string[];
  /**
   * The signed-in account this was recorded for, or absent for a visitor who
   * was not signed in. The list lives in the browser, so without this the next
   * person to sign in on the same machine would see the last one's messages.
   */
  owner?: string;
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
  /**
   * Ids the visitor dismissed or cleared, with when. A release notice is
   * delivered again on every visit and a server row can outlive a failed
   * delete, so without this a cleared notice came straight back.
   */
  dismissed: Record<string, string>;
}

export interface NotificationInput {
  id?: string;
  key?: string;
  category: NotificationCategory;
  title: string;
  body?: string;
  href?: string;
  createdAt?: string;
  sourceIds?: string[];
  owner?: string | null;
}

/** How many dismissals are remembered. Older ones are also aged out. */
export const DISMISSED_LIMIT = 500;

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
    dismissed: {},
  };
}

function cleanIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const id = entry.trim();
    if (id && id.length <= 200 && !out.includes(id)) out.push(id);
  }
  return out.slice(0, 50);
}

const union = (a: readonly string[] = [], b: readonly string[] = []) => {
  const out = [...a];
  for (const id of b) if (!out.includes(id)) out.push(id);
  return out;
};

/** The ids a dismissal is remembered under: the line and every server row. */
function tombstoneIds(item: AppNotification): string[] {
  return [item.id, ...(item.sourceIds ?? []).map((id) => `srv:${id}`)];
}

function isDismissed(
  centre: NotificationCentre,
  item: AppNotification,
): boolean {
  const dismissed = centre.dismissed ?? {};
  return tombstoneIds(item).some((id) => id in dismissed);
}

function remember(
  dismissed: Record<string, string>,
  items: readonly AppNotification[],
  now: Date,
): Record<string, string> {
  const at = now.toISOString();
  const next = { ...dismissed };
  for (const item of items) for (const id of tombstoneIds(item)) next[id] = at;
  return pruneDismissed(next, now);
}

/** Old dismissals go, and only the newest few hundred are kept. */
export function pruneDismissed(
  dismissed: Record<string, string>,
  now: Date = new Date(),
): Record<string, string> {
  const cutoff = now.getTime() - NOTIFICATION_MAX_AGE_MS;
  const entries = Object.entries(dismissed)
    .filter(([, at]) => {
      const time = new Date(at).getTime();
      return Number.isFinite(time) && time >= cutoff;
    })
    .sort((a, b) => new Date(b[1]).getTime() - new Date(a[1]).getTime())
    .slice(0, DISMISSED_LIMIT);
  return Object.fromEntries(entries);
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
  const sourceIds = cleanIds(input.sourceIds);
  const owner =
    typeof input.owner === "string" && input.owner.trim()
      ? input.owner.trim()
      : undefined;
  return {
    id,
    key,
    category: input.category,
    title,
    ...(body ? { body } : {}),
    ...(href ? { href } : {}),
    createdAt,
    readAt: null,
    ...(sourceIds.length ? { sourceIds } : {}),
    ...(owner ? { owner } : {}),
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
/**
 * The same notice delivered a second time is not a new notice. Server rows are
 * sent on every sign-in until the server hears they were read, and a release
 * notice is sent on every visit, so a delivery that matches something already
 * in the list (by id or by server row) settles into it instead of stacking,
 * and one the visitor already read or dismissed stays read or dismissed.
 */
export function addNotification(
  centre: NotificationCentre,
  input: NotificationInput,
  now: Date = new Date(),
): NotificationCentre {
  const item = normaliseItem(input, centre.items.length, now);
  if (!item) return centre;
  if (isDismissed(centre, item)) return centre;

  const sources = item.sourceIds ?? [];
  const same = centre.items.findIndex(
    (entry) =>
      entry.id === item.id ||
      (sources.length > 0 &&
        (entry.sourceIds ?? []).some((id) => sources.includes(id))),
  );
  if (same >= 0) {
    const entry = centre.items[same];
    // Already dealt with: a redelivery does not make it unread again.
    if (entry.readAt) return centre;
    return replaceAt(centre, same, item, now);
  }

  const existing = centre.items.findIndex(
    (entry) => entry.key === item.key && !entry.readAt,
  );
  if (existing >= 0) {
    const entry = centre.items[existing];
    // The server's copy names the sender and is the one that can be marked
    // read across devices; the page's own quicker guess adds nothing to it.
    if ((entry.sourceIds ?? []).length > 0 && sources.length === 0) {
      return centre;
    }
    return replaceAt(centre, existing, item, now);
  }
  return { ...centre, items: pruneCentre([item, ...centre.items], now) };
}

function replaceAt(
  centre: NotificationCentre,
  index: number,
  item: AppNotification,
  now: Date,
): NotificationCentre {
  const items = centre.items.map((entry, at) => {
    if (at !== index) return entry;
    const sourceIds = union(entry.sourceIds, item.sourceIds);
    const owner = item.owner ?? entry.owner;
    const createdAt =
      new Date(item.createdAt).getTime() >= new Date(entry.createdAt).getTime()
        ? item.createdAt
        : entry.createdAt;
    const next: AppNotification = { ...item, id: entry.id, createdAt };
    if (sourceIds.length) next.sourceIds = sourceIds;
    else delete next.sourceIds;
    if (owner) next.owner = owner;
    else delete next.owner;
    return next;
  });
  return { ...centre, items: pruneCentre(items, now) };
}

/** Everything recorded for another account goes; visitor history stays. */
export function keepOwner(
  centre: NotificationCentre,
  owner: string | null,
): NotificationCentre {
  const items = centre.items.filter(
    (item) => !item.owner || item.owner === owner,
  );
  return items.length === centre.items.length ? centre : { ...centre, items };
}

/**
 * Bring the list in line with what the server says about its rows: read on
 * another device, or deleted there. A line that stands for several rows only
 * changes once all of them have; until then it stands for the rest.
 */
export function applyServerState(
  centre: NotificationCentre,
  state: { read?: readonly string[]; gone?: readonly string[] },
  now: Date = new Date(),
): NotificationCentre {
  const read = new Set(state.read ?? []);
  const gone = new Set(state.gone ?? []);
  if (read.size === 0 && gone.size === 0) return centre;
  const at = now.toISOString();
  let changed = false;
  const items: AppNotification[] = [];
  for (const item of centre.items) {
    const sources = item.sourceIds ?? [];
    if (sources.length === 0) {
      items.push(item);
      continue;
    }
    if (sources.every((id) => gone.has(id))) {
      changed = true;
      continue;
    }
    const settled = sources.filter((id) => gone.has(id) || read.has(id));
    if (!item.readAt && settled.length === sources.length) {
      changed = true;
      items.push({ ...item, readAt: at });
      continue;
    }
    if (!item.readAt && settled.length > 0) {
      // Some rows were read elsewhere: the line now stands for the rest.
      changed = true;
      items.push({
        ...item,
        sourceIds: sources.filter((id) => !settled.includes(id)),
      });
      continue;
    }
    items.push(item);
  }
  return changed ? { ...centre, items } : centre;
}

/** The server rows behind the given lines, for telling the server. */
export function sourceIdsOf(
  centre: NotificationCentre,
  ids: Iterable<string>,
): string[] {
  const wanted = new Set(ids);
  let out: string[] = [];
  for (const item of centre.items) {
    if (wanted.has(item.id)) out = union(out, item.sourceIds);
  }
  return out;
}

/** Unread lines that open this page: the visitor is now looking at them. */
export function unreadIdsForHref(
  centre: NotificationCentre,
  href: string,
): string[] {
  const path = href.replace(/\/+$/, "") || "/";
  return visibleItems(centre)
    .filter(
      (item) =>
        !item.readAt &&
        item.href !== undefined &&
        (item.href.replace(/\/+$/, "") || "/") === path,
    )
    .map((item) => item.id);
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
  now: Date = new Date(),
): NotificationCentre {
  const gone = centre.items.filter((item) => item.id === id);
  if (gone.length === 0) return centre;
  return {
    ...centre,
    items: centre.items.filter((item) => item.id !== id),
    dismissed: remember(centre.dismissed ?? {}, gone, now),
  };
}

/**
 * Clear what the visitor can see.
 *
 * A category that is switched off keeps its history until it is switched back
 * on, so "Clear all" in the panel clears the categories the panel is showing and
 * leaves the hidden ones alone. Clearing them too would delete history the
 * visitor could not see at the moment they pressed the button.
 */
export function clearAll(
  centre: NotificationCentre,
  now: Date = new Date(),
): NotificationCentre {
  const hidden = (item: AppNotification) =>
    centre.prefs.categories[item.category] === false;
  const gone = centre.items.filter((item) => !hidden(item));
  if (gone.length === 0) return centre;
  return {
    ...centre,
    items: centre.items.filter(hidden),
    dismissed: remember(centre.dismissed ?? {}, gone, now),
  };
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
  const sourceIds = cleanIds(source.sourceIds);
  const owner =
    typeof source.owner === "string" && source.owner.trim()
      ? source.owner.trim()
      : undefined;
  return {
    id,
    key,
    category: source.category,
    title,
    ...(body ? { body } : {}),
    ...(href ? { href } : {}),
    createdAt,
    readAt: readAt ?? null,
    ...(sourceIds.length ? { sourceIds } : {}),
    ...(owner ? { owner } : {}),
  };
}

function parseDismissed(raw: unknown, now: Date): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || id.length > 200 || typeof at !== "string") continue;
    const when = iso(at);
    if (when) out[id] = when;
  }
  return pruneDismissed(out, now);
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
    dismissed: parseDismissed(source.dismissed, now),
  };
}

export function serialiseCentre(centre: NotificationCentre): string {
  return JSON.stringify({
    version: NOTIFICATION_STORAGE_VERSION,
    items: centre.items,
    prefs: centre.prefs,
    dismissed: centre.dismissed ?? {},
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
