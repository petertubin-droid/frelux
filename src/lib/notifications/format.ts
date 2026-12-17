/**
 * How a notification's age reads to a person.
 *
 * "3 minutes ago" is written by the browser's own RelativeTimeFormat, so it is
 * in the visitor's language and their grammar, not in an English string with a
 * number pushed into it. The rules here are only about which unit to use and
 * when "just now" is kinder than "0 seconds ago".
 */

export type RelativeUnit = "second" | "minute" | "hour" | "day" | "month";

export interface RelativeParts {
  value: number;
  unit: RelativeUnit;
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

/**
 * The unit a timestamp is closest to, measured backwards from `now`.
 *
 * Under a minute is "just now" rather than a count, because a number that
 * changes every few seconds pulls the eye to the panel and away from the work.
 * A future timestamp (a clock that disagrees with the server) reads as just now
 * rather than "in 4 hours".
 */
export function relativeParts(
  iso: string,
  now: Date = new Date(),
): RelativeParts | null {
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at)) return null;
  const seconds = Math.round((now.getTime() - at) / 1000);
  if (seconds < MINUTE) return null;
  if (seconds < HOUR) return { value: -Math.floor(seconds / MINUTE), unit: "minute" };
  if (seconds < DAY) return { value: -Math.floor(seconds / HOUR), unit: "hour" };
  if (seconds < MONTH) return { value: -Math.floor(seconds / DAY), unit: "day" };
  return { value: -Math.floor(seconds / MONTH), unit: "month" };
}

/**
 * The age as words, in the visitor's language. Falls back to the raw date when
 * the browser has no RelativeTimeFormat, which is honest rather than blank.
 */
export function relativeTime(
  iso: string,
  language = "en",
  now: Date = new Date(),
): string {
  const parts = relativeParts(iso, now);
  if (!parts) return "";
  try {
    return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(
      parts.value,
      parts.unit,
    );
  } catch {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  }
}

/** The absolute time, for the title attribute a pointer reveals. */
export function absoluteTime(iso: string, language = "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(language, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
