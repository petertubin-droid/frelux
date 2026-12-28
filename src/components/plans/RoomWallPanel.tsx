/**
 * The walls between rooms, in the drawer.
 *
 * Picking a wall here or on the board opens its line, which can be typed or
 * nudged; a door, window or archway can be hung in it; and a wall with one room
 * either side can be taken away to join them. With a room chosen, the panel
 * also divides it with a new wall, across or along. Every number reads in the
 * visitor's own units.
 */
import { useMemo, useState } from "react";
import { Columns2, DoorOpen, Rows2, Trash2 } from "lucide-react";
import type { OpeningCategory } from "@/lib/estimation/openings";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { smallButton, unitsFor } from "@/components/plans/WallInspector";
import type { UnitSystem } from "@/lib/international/units-display";
import {
  PRESET_GRID_M,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import {
  addOpeningToRoomWall,
  addRoomInside,
  moveRoomWall,
  promoteRoomWallToPartition,
  removeRoomWall,
  roomWallDepth,
  roomWallLabel,
  roomWallLength,
  roomWallsOnFloor,
  splitRoom,
  type RoomWallAxis,
} from "@/lib/plans/room-walls";

export interface RoomWallPanelProps {
  document: PresetDocument;
  floor: number;
  selectedKey: string | null;
  onSelectKey: (key: string | null) => void;
  /** The room chosen on the board, which the divide buttons cut. */
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onMarkWallSpan?: (wallId: string) => void;
  unitSystem?: UnitSystem;
  marketCode?: string | null;
  commit: (
    next: PresetDocument | ((current: PresetDocument) => PresetDocument),
    label: string,
  ) => void;
}

const OPENINGS: Array<{ category: OpeningCategory; label: string }> = [
  { category: "internal_door", label: "Door" },
  { category: "window", label: "Window" },
];

export function RoomWallPanel({
  document,
  floor,
  selectedKey,
  onSelectKey,
  selectedRoomId,
  onSelectRoom,
  onMarkWallSpan,
  unitSystem = "metric",
  marketCode,
  commit,
}: RoomWallPanelProps) {
  const u = unitsFor(unitSystem);
  const [notice, setNotice] = useState<string | null>(null);
  const walls = useMemo(
    () => roomWallsOnFloor(document, floor),
    [document, floor],
  );
  const selected = walls.find((wall) => wall.key === selectedKey) ?? null;
  // A turned wall is placed by the depth of the room before it; its line in
  // the tilted frame is not a distance anyone can measure on the plan.
  const depth = selected ? roomWallDepth(document, selected) : null;
  const depthRoom = depth
    ? document.rooms.find((entry) => entry.id === depth.roomId)
    : undefined;
  const room = document.rooms.find((entry) => entry.id === selectedRoomId);

  const divide = (axis: RoomWallAxis) => {
    if (!room) return;
    const at = axis === "vertical" ? room.x + room.w / 2 : room.y + room.h / 2;
    const snapped = Math.round(at / PRESET_GRID_M) * PRESET_GRID_M;
    const {
      document: next,
      newRoomId,
      reason,
    } = splitRoom(document, room.id, axis, snapped);
    if (!newRoomId) {
      setNotice(
        reason ??
          `${room.name} is too small to divide that way: each part needs its minimum width.`,
      );
      return;
    }
    setNotice(null);
    commit(() => next, "divide room");
    const wall = roomWallsOnFloor(next, floor).find(
      (entry) =>
        entry.axis === axis &&
        entry.before.includes(room.id) &&
        entry.after.includes(newRoomId),
    );
    if (wall) onSelectKey(wall.key);
  };

  const take = () => {
    if (!selected) return;
    const { document: next, reason } = removeRoomWall(document, selected.key);
    if (reason) {
      setNotice(reason);
      return;
    }
    setNotice(null);
    commit(() => next, "remove room wall");
    onSelectKey(null);
    onSelectRoom(selected.before[0]);
  };

  return (
    <section
      id="studio-room-walls"
      data-tutorial="room-walls"
      aria-label="Walls between rooms"
      className="rounded-xl border border-border bg-card p-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Walls between rooms
      </h2>

      {room && (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground">
            Divide {room.name}:
          </span>
          <button
            type="button"
            className={smallButton}
            aria-label={`Divide ${room.name} with a wall across`}
            onClick={() => divide("horizontal")}
          >
            <Rows2 className="h-3.5 w-3.5" aria-hidden />
            Across
          </button>
          <button
            type="button"
            className={smallButton}
            aria-label={`Divide ${room.name} with a wall down`}
            onClick={() => divide("vertical")}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden />
            Down
          </button>
          <button
            type="button"
            data-testid="add-room-inside"
            className={smallButton}
            aria-label={`Add a room inside ${room.name}`}
            onClick={() => {
              const res = addRoomInside(document, room.id);
              if (!res.newRoomId) {
                setNotice(res.reason ?? "Could not place a room inside.");
                return;
              }
              setNotice(null);
              commit(() => res.document, "add room inside");
              onSelectRoom(res.newRoomId);
            }}
          >
            Add inside
          </button>
        </div>
      )}

      {walls.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Rooms that meet side by side share a wall. Put two rooms together, or
          divide one, and the wall between them appears here.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-1" aria-label="Room walls">
          {walls.map((wall) => (
            <li key={wall.key}>
              <button
                type="button"
                aria-pressed={wall.key === selectedKey}
                onClick={() =>
                  onSelectKey(wall.key === selectedKey ? null : wall.key)
                }
                className={`${smallButton} ${
                  wall.key === selectedKey
                    ? "border-primary bg-primary/10 text-primary"
                    : ""
                }`}
              >
                {roomWallLabel(document, wall)},{" "}
                {u.toLong(roomWallLength(wall)).toFixed(2)} {u.long}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <label className="block">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">
              {depth
                ? `Depth of ${depthRoom?.name ?? "room"}, to this wall (${u.long})`
                : selected.axis === "vertical"
                  ? `Line, from the left (${u.long})`
                  : `Line, from the top (${u.long})`}
            </span>
            <DraftNumberField
              aria-label="Room wall position"
              value={
                Math.round(u.toLong(depth ? depth.depthM : selected.at) * 100) /
                100
              }
              min={0}
              max={Math.ceil(u.toLong(200) * 100) / 100}
              step={u.longStep}
              decimals={u.longDecimals}
              onCommit={(typed) =>
                commit(
                  (current) =>
                    moveRoomWall(
                      current,
                      selected.key,
                      depth
                        ? selected.at - depth.depthM + u.fromLong(typed)
                        : u.fromLong(typed),
                    ),
                  "move room wall",
                )
              }
            />
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              The rooms either side grow and shrink with it; it stops before a
              room gets too small. Drag it on the board, or use the arrow keys.
            </span>
          </label>
          <div className="flex flex-wrap gap-1">
            {OPENINGS.map(({ category, label }) => (
              <button
                key={category}
                type="button"
                className={smallButton}
                aria-label={`Add a ${label.toLowerCase()} to the wall between rooms`}
                onClick={() => {
                  const next = addOpeningToRoomWall(
                    document,
                    selected.key,
                    category,
                    marketCode,
                  );
                  if (next === document) {
                    setNotice(
                      `The wall is too short for a ${label.toLowerCase()}.`,
                    );
                    return;
                  }
                  setNotice(null);
                  commit(() => next, `add ${label.toLowerCase()}`);
                }}
              >
                <DoorOpen className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            ))}
            {onMarkWallSpan && (
              <button
                type="button"
                data-testid="room-wall-mark-span"
                className={smallButton}
                aria-label="Mark a point-to-point stretch on this shared wall to delete, reshape or add openings"
                onClick={() => {
                  const promoted = promoteRoomWallToPartition(
                    document,
                    selected.key,
                  );
                  if (!promoted.wallId) {
                    setNotice(
                      promoted.reason ?? "Could not open this wall for span editing.",
                    );
                    return;
                  }
                  setNotice(null);
                  if (promoted.document !== document) {
                    commit(() => promoted.document, "promote shared wall");
                  }
                  onSelectKey(null);
                  onMarkWallSpan(promoted.wallId);
                }}
              >
                Mark span (A to B)
              </button>
            )}
            <button
              type="button"
              className={`${smallButton} text-destructive`}
              aria-label="Remove the wall and join the rooms"
              onClick={take}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Join rooms
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p role="alert" className="mt-2 text-xs text-amber-700">
          {notice}
        </p>
      )}
    </section>
  );
}
