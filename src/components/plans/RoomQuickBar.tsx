/**
 * RoomQuickBar: the controls for the room in hand, on top of the board.
 *
 * The inspector beside the board holds every field a room has, but on a phone
 * it sits a screen away from the drawing, and on a desktop it is a glance away
 * from the room being drawn. The everyday edits (the name, the use, the size,
 * and hanging a door or a window) are kept here, next to the drawing, so a plan
 * can be drawn without leaving it.
 *
 * The field captions are drawn beside the fields and each field carries its
 * own accessible name ("Selected room width"), so the bar never repeats the
 * inspector's labels and a screen reader can tell the two apart.
 *
 * The door and window tools put an opening "in the hand": the board then shows
 * where it would land on the wall under the pointer, and a click places it.
 */

import type { RefObject } from "react";
import { Copy, DoorOpen, PanelTop, Trash2, X } from "lucide-react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import type { PresetRoom } from "@/lib/plans/preset-document";
import { SPACE_TYPE_LABELS, type SpaceType } from "@/lib/measurement/types";
import type { PlacingOpening } from "@/components/plans/PresetCanvas";

export interface OpeningTool extends PlacingOpening {
  key: string;
}

export interface RoomQuickBarProps {
  room: PresetRoom | null;
  tools: readonly OpeningTool[];
  /** The tool in the hand, by key, or null. */
  activeTool: string | null;
  onPickTool: (key: string | null) => void;
  spaceTypes: readonly SpaceType[];
  onRename: (name: string) => void;
  onChangeUse: (use: SpaceType) => void;
  /** A width or depth typed in the visitor's unit. */
  onResize: (side: "w" | "h", typed: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  unitLabel: string;
  /** Metres to the visitor's unit, for the size fields. */
  toInput: (metres: number) => number;
  minSideM: number;
  maxSideM: number;
  nameRef: RefObject<HTMLInputElement>;
}

const toolIcon = (category: PlacingOpening["category"]) =>
  category === "window" ? (
    <PanelTop className="h-4 w-4" aria-hidden />
  ) : (
    <DoorOpen className="h-4 w-4" aria-hidden />
  );

export function RoomQuickBar({
  room,
  tools,
  activeTool,
  onPickTool,
  spaceTypes,
  onRename,
  onChangeUse,
  onResize,
  onDuplicate,
  onDelete,
  unitLabel,
  toInput,
  minSideM,
  maxSideM,
  nameRef,
}: RoomQuickBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Room and opening tools"
      className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-2 shadow-sm"
    >
      <div
        className="flex items-center gap-1 rounded-lg border border-border bg-background p-1"
        role="group"
        aria-label="Place on a wall"
      >
        {tools.map((tool) => {
          const active = tool.key === activeTool;
          return (
            <button
              key={tool.key}
              type="button"
              aria-pressed={active}
              title={`${tool.label} ${tool.widthMm} mm: click a wall on the board to place it`}
              onClick={() => onPickTool(active ? null : tool.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-foreground hover:bg-accent"
              }`}
            >
              {toolIcon(tool.category)}
              {tool.label}
            </button>
          );
        })}
        {activeTool && (
          <button
            type="button"
            onClick={() => onPickTool(null)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> Cancel
          </button>
        )}
      </div>

      {room ? (
        <>
          <div className="flex min-w-[9rem] flex-1 flex-col">
            <span
              aria-hidden
              className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Room name
            </span>
            <input
              ref={nameRef}
              value={room.name}
              aria-label="Selected room name"
              placeholder="Name this room"
              onChange={(event) => onRename(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="mt-0.5 rounded-md border border-border bg-background px-2 py-1.5 text-sm font-medium"
            />
          </div>
          <div className="flex flex-col">
            <span
              aria-hidden
              className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Use
            </span>
            <select
              value={room.spaceType}
              aria-label="Selected room use"
              onChange={(event) => onChangeUse(event.target.value as SpaceType)}
              className="mt-0.5 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
            >
              {spaceTypes.map((type) => (
                <option key={type} value={type}>
                  {SPACE_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
          {(
            [
              ["w", room.w, "Width"],
              ["h", room.h, "Depth"],
            ] as const
          ).map(([side, metres, label]) => (
            <div key={side} className="flex w-24 flex-col">
              <span
                aria-hidden
                className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {label} ({unitLabel})
              </span>
              <DraftNumberField
                value={toInput(metres)}
                min={toInput(minSideM)}
                max={toInput(maxSideM)}
                aria-label={`Selected room ${label.toLowerCase()} (${unitLabel})`}
                onCommit={(typed) => onResize(side, typed)}
                className="mt-0.5 rounded-md border border-border bg-background px-2 py-1.5 text-sm tabular-nums"
              />
            </div>
          ))}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onDuplicate}
              aria-label={`Duplicate ${room.name || "room"}`}
              title="Duplicate room"
              className="rounded-md border border-border p-2 hover:bg-accent"
            >
              <Copy className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${room.name || "room"}`}
              title="Delete room"
              className="rounded-md border border-border p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </>
      ) : (
        <p className="px-1 py-1.5 text-sm text-muted-foreground">
          Click a room to name it and size it, or pick a door or window and
          click a wall.
        </p>
      )}
    </div>
  );
}

export default RoomQuickBar;
