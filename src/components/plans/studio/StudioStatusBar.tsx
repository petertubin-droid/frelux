/**
 * The CAD status bar along the foot of the laptop workspace (2026-12-28).
 *
 * A drawing program always says where the pointer is and what is chosen, so a
 * draughtsman can place a wall at 4.35 m without counting grid squares. The
 * pointer position comes from a small store the board writes to, so moving the
 * mouse redraws this bar alone.
 */
import { useSyncExternalStore } from "react";
import { Keyboard, Magnet } from "lucide-react";
import type { CursorStore } from "./studio-helpers";

export function StudioStatusBar({
  cursor,
  formatLength,
  chosen,
  magnet,
  floorLabel,
  onShowShortcuts,
}: {
  cursor: CursorStore;
  /** Metres to the visitor's units. */
  formatLength: (metres: number) => string;
  /** What is chosen on the board, already worded; null when nothing is. */
  chosen: string | null;
  magnet: boolean;
  floorLabel: string;
  onShowShortcuts: () => void;
}) {
  const point = useSyncExternalStore(cursor.subscribe, cursor.get, cursor.get);
  return (
    <div
      data-studio-statusbar
      role="status"
      aria-live="off"
      aria-label="Drawing status"
      className="studio-statusbar flex h-7 shrink-0 items-center gap-3 border-t border-border bg-background/90 px-3 font-mono text-[11px] text-muted-foreground"
    >
      <span data-testid="status-cursor" className="min-w-[11rem] tabular-nums">
        {point
          ? `X ${formatLength(point.x)}   Y ${formatLength(point.y)}`
          : "X --   Y --"}
      </span>
      <span aria-hidden className="h-3.5 w-px bg-border" />
      <span data-testid="status-chosen" className="min-w-0 flex-1 truncate">
        {chosen ?? "Nothing chosen"}
      </span>
      <span className="hidden md:inline">{floorLabel}</span>
      <span
        className={`inline-flex items-center gap-1 ${magnet ? "text-sky-400" : ""}`}
      >
        <Magnet className="h-3 w-3" aria-hidden />
        {magnet ? "Snap on" : "Snap off"}
      </span>
      <button
        type="button"
        onClick={onShowShortcuts}
        aria-keyshortcuts="Shift+Slash"
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-sans text-[11px] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Keyboard className="h-3.5 w-3.5" aria-hidden />
        Shortcuts <kbd className="rounded border border-border px-1">?</kbd>
      </button>
    </div>
  );
}
