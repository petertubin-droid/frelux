/**
 * The tab a calculator hub should open for a `?mode=` value. A missing,
 * mistyped or retired mode (an old bookmark, a hand-edited link) opens the
 * hub's default tab instead of an empty panel with no tab selected.
 */
export function resolveTabMode(
  mode: string | null,
  tabs: readonly { id: string }[],
  fallback: string,
): string {
  return mode && tabs.some((t) => t.id === mode) ? mode : fallback;
}
