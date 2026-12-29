/**
 * Reading a plan from a photo of a drawing. Moved out of src/pages/PlanStudio.tsx.
 */
import type * as React from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { getStoredUnitSystem } from "@/lib/international/units-display";
import OcrDrawingReader from "@/components/plans/OcrDrawingReader";
import { type BoardView } from "@/lib/plans/use-board-view";
import { type PresetDocument } from "@/lib/plans/preset-document";

export interface OcrReaderSectionProps {
  boardView: BoardView;
  commit: (
    next: PresetDocument | ((current: PresetDocument) => PresetDocument),
    coalesceKey?: string | undefined,
    label?: string | undefined,
  ) => void;
  marketCode: string;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  onClearAllSelections?: () => void;
  setStatus: React.Dispatch<React.SetStateAction<string | null>>;
}

export function OcrReaderSection({
  boardView,
  commit,
  marketCode,
  setSelectedId,
  onClearAllSelections,
  setStatus,
}: OcrReaderSectionProps) {
  return (
    <section className={drawerSectionClass(boardView.viewport)}>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Read a plan from a photo
      </h2>
      <p className="mt-2 text-xs text-muted-foreground">
        Photograph a printed or hand-drawn plan and the studio reads the room
        names, dimensions, and the doors and windows it marks off it. Sizes are
        read in your units (
        {getStoredUnitSystem() === "imperial" ? "feet and inches" : "metres"}
        ); check the openings against the drawing before measuring.
      </p>
      <OcrDrawingReader
        marketCode={marketCode}
        useLabel="Use this plan on the board"
        onUse={(next, result) => {
          commit(next);
          if (onClearAllSelections) onClearAllSelections();
          else setSelectedId(null);
          setStatus(
            `Read ${result.review.roomsFound} room${result.review.roomsFound === 1 ? "" : "s"} from the drawing. Place the doors and windows, then measure.`,
          );
        }}
      />
    </section>
  );
}
