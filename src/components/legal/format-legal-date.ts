/**
 * "Last updated" in words. A date-only string ("2026-10-30") is a calendar
 * date, not a moment: `new Date()` reads it as UTC midnight, and formatting
 * it in the visitor's zone showed the day before everywhere west of UTC
 * (the Americas saw "October 29"). Date-only values are formatted in UTC.
 */
export function formatLegalDate(value: string): string | null {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(dateOnly ? { timeZone: "UTC" } : {}),
  });
}
