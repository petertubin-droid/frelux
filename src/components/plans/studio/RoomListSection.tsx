/**
 * The rooms on the current floor. Moved out of src/pages/PlanStudio.tsx.
 */
import type * as React from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { Plus } from "lucide-react";
import { areaReadout } from "@/components/plans/studio/studio-helpers";
import { type BoardView } from "@/lib/plans/use-board-view";
import { type PresetRoom } from "@/lib/plans/preset-document";

export interface RoomListSectionProps {
  addRoomAndSelect: () => void;
  boardView: BoardView;
  floor: number;
  floors: number;
  roomsOnBoard: PresetRoom[];
  selectedId: string | null;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedOpeningId: React.Dispatch<React.SetStateAction<string | null>>;
}

export function RoomListSection({
  addRoomAndSelect,
  boardView,
  floor,
  floors,
  roomsOnBoard,
  selectedId,
  setSelectedId,
  setSelectedOpeningId,
}: RoomListSectionProps) {
  return (
    <section className={drawerSectionClass(boardView.viewport)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Rooms
        </h2>
        <button
          type="button"
          onClick={addRoomAndSelect}
          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium hover:bg-accent"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Add
        </button>
      </div>
      {roomsOnBoard.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {`No rooms ${floors > 1 ? `on floor ${floor + 1} ` : ""}yet. Add one, then name it and hang its doors and windows on the walls.`}
        </p>
      ) : (
        <ul
          className="mt-2 space-y-1"
          aria-label={
            floors > 1 ? `Rooms on floor ${floor + 1}` : "Rooms in this plan"
          }
        >
          {roomsOnBoard.map((room) => {
            const isChosen = room.id === selectedId;
            return (
              <li key={room.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(room.id);
                    setSelectedOpeningId(null);
                  }}
                  aria-pressed={isChosen}
                  className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-sm transition ${
                    isChosen
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border hover:bg-accent"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {room.name.trim() || "Unnamed room"}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {areaReadout(room.w * room.h)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
