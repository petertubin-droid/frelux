/**
 * The plans saved in this browser: the guest library. Moved out of src/pages/PlanStudio.tsx.
 */
import type * as React from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { areaReadout } from "@/components/plans/studio/studio-helpers";
import { measuresOf, type PresetDocument } from "@/lib/plans/preset-document";
import { writeLibrary, type SavedPreset } from "@/lib/plans/local-library";
import { Trash2 } from "lucide-react";
import { type BoardView } from "@/lib/plans/use-board-view";

export interface BrowserLibrarySectionProps {
  boardView: BoardView;
  library: SavedPreset[];
  loadDrawing: (next: PresetDocument, label?: string) => void;
  setLibrary: React.Dispatch<React.SetStateAction<SavedPreset[]>>;
  setStatus: React.Dispatch<React.SetStateAction<string | null>>;
}

export function BrowserLibrarySection({
  boardView,
  library,
  loadDrawing,
  setLibrary,
  setStatus,
}: BrowserLibrarySectionProps) {
  return (
    <section className={drawerSectionClass(boardView.viewport)}>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Saved in this browser
      </h2>
      {library.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Nothing saved yet. Save a preset and it stays on this device.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border text-sm">
          {library.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-2 py-2"
            >
              <button
                type="button"
                onClick={() => {
                  loadDrawing(entry.document);
                  setStatus(`Opened "${entry.name}".`);
                }}
                className="text-left hover:text-primary"
              >
                <span className="font-medium">{entry.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {entry.document.rooms.length === 0 &&
                  (entry.document.partitions?.length ?? 0) > 0
                    ? `${entry.document.partitions!.length} standalone wall${entry.document.partitions!.length === 1 ? "" : "s"}`
                    : `${entry.document.rooms.length} room${entry.document.rooms.length === 1 ? "" : "s"} · ${areaReadout(measuresOf(entry.document).floorAreaM2)}`}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete ${entry.name}`}
                onClick={() => {
                  const next = library.filter((item) => item.id !== entry.id);
                  setLibrary(next);
                  if (!writeLibrary(next)) {
                    setStatus(
                      `"${entry.name}" was removed from this list, but the browser would not update its storage, so it may return when the page reloads.`,
                    );
                  }
                }}
                className="text-muted-foreground hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
