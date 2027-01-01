/**
 * Helpers for tracking and presenting when a user last visited Frelux.
 * Keeps relative timestamps, activity tiers, and visit heartbeat throttling
 * pure and easy to test.
 */

export type UserActivityBucket =
  | "today"
  | "week"
  | "month"
  | "inactive"
  | "never";

export const VISIT_PING_INTERVAL_MS = 15 * 60 * 1000;
const VISIT_PING_STORAGE_PREFIX = "frelux:last-visit-ping:";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const USER_ACTIVITY_LABELS: Record<UserActivityBucket, string> = {
  today: "Active today",
  week: "This week",
  month: "This month",
  inactive: "30+ days ago",
  never: "Not recorded",
};

export const USER_ACTIVITY_BADGE_CLASSES: Record<UserActivityBucket, string> = {
  today:
    "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  week: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300",
  month: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  inactive: "bg-muted text-muted-foreground border-border",
  never: "bg-muted/60 text-muted-foreground/80 border-border/60",
};

function parseTimestamp(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== "string") return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getUserActivityBucket(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): UserActivityBucket {
  const ts = parseTimestamp(iso);
  if (ts === null) return "never";
  const ageMs = Math.max(0, nowMs - ts);
  if (ageMs <= DAY_MS) return "today";
  if (ageMs <= 7 * DAY_MS) return "week";
  if (ageMs <= 30 * DAY_MS) return "month";
  return "inactive";
}

export function formatLastVisitedRelative(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  const ts = parseTimestamp(iso);
  if (ts === null) return "Never recorded";
  const diffMs = Math.max(0, nowMs - ts);
  if (diffMs < MINUTE_MS) return "Just now";
  if (diffMs < HOUR_MS) {
    const mins = Math.floor(diffMs / MINUTE_MS);
    return `${mins}m ago`;
  }
  if (diffMs < DAY_MS) {
    const hours = Math.floor(diffMs / HOUR_MS);
    return `${hours}h ago`;
  }
  const days = Math.floor(diffMs / DAY_MS);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

export function formatLastVisitedExact(
  iso: string | null | undefined,
): string {
  const ts = parseTimestamp(iso);
  if (ts === null) return "No visit timestamp recorded yet";
  return new Date(ts).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// In-memory fallback so throttling still works when sessionStorage is blocked.
const memoryLastPing = new Map<string, number>();

export function shouldPingUserVisit(
  userId: string,
  nowMs: number = Date.now(),
): boolean {
  if (!userId) return false;
  let last = memoryLastPing.get(userId) ?? 0;
  try {
    const stored = window.sessionStorage.getItem(
      `${VISIT_PING_STORAGE_PREFIX}${userId}`,
    );
    const parsed = stored ? Number(stored) : 0;
    if (Number.isFinite(parsed) && parsed > last) last = parsed;
  } catch {
    // Ignore storage access errors in private/restricted browsers.
  }
  return nowMs - last >= VISIT_PING_INTERVAL_MS;
}

export function markUserVisitPinged(
  userId: string,
  nowMs: number = Date.now(),
): void {
  if (!userId) return;
  memoryLastPing.set(userId, nowMs);
  try {
    window.sessionStorage.setItem(
      `${VISIT_PING_STORAGE_PREFIX}${userId}`,
      String(nowMs),
    );
  } catch {
    // Ignore storage access errors in private/restricted browsers.
  }
}

export function clearUserVisitPingCache(userId?: string): void {
  if (userId) {
    memoryLastPing.delete(userId);
    try {
      window.sessionStorage.removeItem(`${VISIT_PING_STORAGE_PREFIX}${userId}`);
    } catch {
      // Ignore storage access errors.
    }
    return;
  }
  memoryLastPing.clear();
}
