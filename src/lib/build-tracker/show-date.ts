import { activeLanguageLocale } from "@/lib/international/currency-format";

/** A payment date as the visitor writes dates: 20 Dec 2026, 20.12.2026, Dec 20, 2026. */
// With no language chosen, day-month-year: how most Frelux markets write a date.
export function showDate(
  iso: string,
  locale: string = activeLanguageLocale() ?? "en-GB",
) {
  const time = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(time)) return iso;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(time);
  } catch {
    return iso;
  }
}
