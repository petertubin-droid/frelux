import { useMemo } from "react";

import type { PresetDocument } from "@/lib/plans/preset-document";
import { hasTurnedRooms, studioDrawingSvg } from "@/lib/plans/studio-drawing";

/**
 * The plan as a printed drawing, in the same hand as the published presets.
 * Read-only: editing happens on the board, and this redraws from the same
 * document, so what is shown here is always what is being priced.
 */
export function StudioDrawingSheet({
  document,
  units,
  onEdit,
}: {
  document: PresetDocument;
  units: "metric" | "imperial";
  onEdit: () => void;
}) {
  const svg = useMemo(
    () => (document.rooms.length ? studioDrawingSvg(document, { units }) : ""),
    [document, units],
  );
  const turned = hasTurnedRooms(document);
  return (
    <section
      aria-label="Plan drawing"
      data-testid="studio-drawing-sheet"
      className="mb-2 rounded-lg border border-border bg-white p-2 text-gray-900 shadow-sm"
    >
      {svg ? (
        <div
          className="w-full overflow-auto [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-w-full"
          // The SVG is built by our own renderer from numbers and escaped text.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <p className="p-6 text-center text-sm text-gray-600">
          Add a room on the board to see the drawing.
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-gray-600">
        <span>
          {turned
            ? "Rooms set at an angle are shown square to the sheet here; the board keeps their angle."
            : "Doors and windows are drawn where you placed them."}
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="rounded-md border border-gray-300 px-2 py-1 font-medium text-gray-900 hover:bg-gray-100"
        >
          Back to the board
        </button>
      </div>
    </section>
  );
}
