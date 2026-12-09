/** Parse what a visitor has typed into a plan dimension, or null if unfinished. */
export function parseDraftNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.")
    return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/** What a finished edit stores: in range as typed, clamped, or nothing. */
export function settleDraftNumber(
  raw: string,
  min: number,
  max: number,
): number | null {
  const parsed = parseDraftNumber(raw);
  if (parsed === null) return null;
  return Math.min(max, Math.max(min, parsed));
}
