// Shared category labels for gallery-backed pages (gallery, case studies).
// Keys match gallery_entries.project_category values.
export const CATEGORY_LABELS: Record<string, string> = {
  painting: "Painting",
  screeding: "Screeding",
  pop_ceiling: "POP Ceiling",
  tiling: "Tiling",
  finishing: "Finishing",
  construction: "Construction",
  other: "Other",
};

export function categoryLabel(key: string): string {
  return CATEGORY_LABELS[key] ?? key.replace(/_/g, " ");
}

/**
 * Formats a completion date for display. A date-only value ("2026-05-01") is a
 * calendar day, not a moment: `new Date("2026-05-01")` is UTC midnight, which
 * `toLocaleDateString()` showed as 30 April to anyone west of Greenwich. Read
 * the day as written; a full timestamp is formatted as before.
 */
export function formatCompletionDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const date = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}
