/**
 * The rewarded-ad "day" is the server's day, not the visitor's.
 *
 * `award_ad_credits` counts completed events with
 * `created_at >= CURRENT_DATE::timestamptz`, and the database runs in UTC, so
 * the daily earn limit resets at 00:00 UTC everywhere. The Rewards counter
 * must count the same day or it disagrees with the server: a Lagos member
 * (UTC+1) at 00:30 local would read "0 / 4" while the server still counts
 * yesterday's ads and refuses the next one. So we count by the UTC day and
 * tell the visitor, in their own clock, when that day ends.
 */

/** Start of the server's current day (00:00 UTC) as epoch ms. */
export function serverDayStartMs(now: Date = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/** When the server's daily limit next resets (the next 00:00 UTC). */
export function nextServerDayReset(now: Date = new Date()): Date {
  return new Date(serverDayStartMs(now) + 24 * 60 * 60 * 1000);
}

/** Completed ad events the server counts against today's limit. */
export function countAdsToday(
  events: ReadonlyArray<{ created_at: string; status: string }>,
  now: Date = new Date(),
): number {
  const start = serverDayStartMs(now);
  const end = start + 24 * 60 * 60 * 1000;
  return events.filter((e) => {
    if (e.status !== "completed") return false;
    const at = Date.parse(e.created_at);
    return Number.isFinite(at) && at >= start && at < end;
  }).length;
}

/**
 * The reset time in the visitor's own clock, e.g. "01:00" in Lagos or
 * "7:00 PM" in New York, with "tomorrow" when the reset falls on the
 * visitor's next calendar day.
 */
export function formatResetTime(
  now: Date = new Date(),
  locale?: string,
  timeZone?: string,
): { time: string; tomorrow: boolean } {
  const reset = nextServerDayReset(now);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(reset);
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone,
    }).format(d);
  return { time, tomorrow: dayKey(reset) !== dayKey(now) };
}

export function resetSentence(now: Date = new Date(), locale?: string): string {
  const { time, tomorrow } = formatResetTime(now, locale);
  return tomorrow ? `Resets tomorrow at ${time}` : `Resets today at ${time}`;
}
