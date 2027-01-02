/**
 * Twice-weekly price updater schedule (single source of truth).
 *
 * The scheduled price updater runs every Monday and Thursday at 09:00 AM
 * Africa/Lagos (WAT / UTC+1), which is 08:00 UTC year-round because
 * Nigeria does not observe daylight saving time.
 */

export const PRICE_UPDATE_CRON = "0 8 * * 1,4";
export const PRICE_UPDATE_JOB_NAME = "price-intel-twice-weekly";
export const LEGACY_PRICE_UPDATE_JOB_NAME = "price-intel-weekly";
export const PRICE_UPDATE_TIMEZONE = "Africa/Lagos";
export const PRICE_UPDATE_HOUR_UTC = 8;
export const PRICE_UPDATE_MINUTE_UTC = 0;
export const PRICE_UPDATE_HOUR_WAT = 9;
export const PRICE_UPDATE_DAYS_UTC: readonly number[] = [1, 4]; // Monday, Thursday
export const PRICE_UPDATE_SCHEDULE_LABEL =
  "Mondays and Thursdays at 09:00 WAT (08:00 UTC)";
export const PRICE_UPDATE_SCHEDULE_ID = "mon-thu-0900-wat";
export const PRICE_UPDATE_ROTATION_GROUPS = 6;

export interface ParsedTwiceWeeklyCron {
  minute: number;
  hourUtc: number;
  dayOfMonth: string;
  month: string;
  daysOfWeek: number[];
}

/** Parses a standard 5-field cron expression into numeric minute, hour, and weekdays. */
export function parseTwiceWeeklyCron(expression: string): ParsedTwiceWeeklyCron | null {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const [minStr, hourStr, dom, month, dowStr] = parts;
  if (!/^\d{1,2}$/.test(minStr) || !/^\d{1,2}$/.test(hourStr)) return null;
  const minute = Number(minStr);
  const hourUtc = Number(hourStr);
  if (minute < 0 || minute > 59 || hourUtc < 0 || hourUtc > 23) return null;
  const daysOfWeek = dowStr
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (daysOfWeek.length === 0 || daysOfWeek.length !== dowStr.split(",").length) {
    return null;
  }
  return {
    minute,
    hourUtc,
    dayOfMonth: dom,
    month,
    daysOfWeek: [...new Set(daysOfWeek)].sort((a, b) => a - b),
  };
}

/** True when the given UTC timestamp falls strictly on a scheduled run slot. */
export function isScheduledPriceUpdateTime(date: Date): boolean {
  return (
    PRICE_UPDATE_DAYS_UTC.includes(date.getUTCDay()) &&
    date.getUTCHours() === PRICE_UPDATE_HOUR_UTC &&
    date.getUTCMinutes() === PRICE_UPDATE_MINUTE_UTC
  );
}

/**
 * Returns the next Monday or Thursday 09:00 WAT (08:00 UTC) run strictly
 * after `now`.
 */
export function nextPriceUpdateRun(now: Date = new Date()): Date {
  const nowMs = now.getTime();
  for (let offsetDays = 0; offsetDays <= 7; offsetDays += 1) {
    const candidate = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + offsetDays,
        PRICE_UPDATE_HOUR_UTC,
        PRICE_UPDATE_MINUTE_UTC,
        0,
        0,
      ),
    );
    if (
      PRICE_UPDATE_DAYS_UTC.includes(candidate.getUTCDay()) &&
      candidate.getTime() > nowMs
    ) {
      return candidate;
    }
  }
  // Unreachable for valid [1, 4] weekday schedule, kept for exhaustive typing.
  return new Date(nowMs + 24 * 3600 * 1000);
}

/** Formats the next scheduled run in WAT (Africa/Lagos) for operator displays. */
export function describeNextPriceUpdate(now: Date = new Date()): string {
  const next = nextPriceUpdateRun(now);
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: PRICE_UPDATE_TIMEZONE,
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${formatter.format(next)} WAT`;
  } catch {
    return `${next.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  }
}

/**
 * Computes the search-source rotation group for a scheduled run.
 *
 * Advances twice per week (Monday = slot 0, Thursday = slot 1) so the 6
 * HTML search groups complete a full cycle in 3 weeks instead of 6.
 * Matches supabase/functions/price-intel-scan/index.ts.
 */
export function rotationGroupForRun(
  now: Date,
  groupCount: number = PRICE_UPDATE_ROTATION_GROUPS,
): number {
  const groups = Math.max(1, Math.floor(groupCount));
  const epochWeek = Math.floor(now.getTime() / (7 * 24 * 3600 * 1000));
  const utcDay = now.getUTCDay();
  const slotInWeek = utcDay >= 3 && utcDay <= 6 ? 1 : 0;
  return (epochWeek * 2 + slotInWeek) % groups;
}
