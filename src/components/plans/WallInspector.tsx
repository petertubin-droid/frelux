/**
 * The walls panel: add a wall, pick one, and change everything about it.
 *
 * A wall is edited the way a room is, because to the person drawing it they are
 * the same kind of thing: something placed on the plan that has a size. So the
 * panel keeps the shape of the room inspector: a list to choose from, then the
 * numbers of the thing chosen, typed into a field that waits for a whole number
 * instead of snapping on the first keystroke.
 *
 * Everything here is a callback to the page, which owns the undo history. The
 * panel keeps no copy of the drawing: it reads the document it is given and
 * reports what the person asked for.
 */
import { useMemo } from "react";
import {
  AppWindow,
  DoorOpen,
  Plus,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Wallpaper,
} from "lucide-react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import {
  WALL_MAX_LENGTH_M,
  WALL_MAX_THICKNESS_MM,
  WALL_MIN_LENGTH_M,
  WALL_MIN_THICKNESS_MM,
  WALL_OPENING_MIN_MM,
  addWall,
  addWallOpening,
  maxOpeningWidthMm,
  moveWallOpening,
  removeWall,
  removeWallOpening,
  rotateWallBy,
  setWallAngle,
  setWallLength,
  setWallThickness,
  wallAngleDeg,
  wallLengthMm,
  wallThicknessM,
  wallsOnFloor,
  type PresetWall,
  type WallOpeningCategory,
} from "@/lib/plans/partition-walls";
import { floorOf, type PresetDocument } from "@/lib/plans/preset-document";

export interface WallInspectorProps {
  document: PresetDocument;
  floor: number;
  selectedWallId: string | null;
  onSelectWall: (wallId: string | null) => void;
  /** Every change goes through the page, which records it for undo. */
  commit: (
    next: (current: PresetDocument) => PresetDocument,
    label?: string,
  ) => void;
}

const OPENING_LABELS: Record<WallOpeningCategory, string> = {
  door: "Door",
  window: "Window",
  opening: "Opening",
};

const OPENING_ICONS: Record<WallOpeningCategory, typeof DoorOpen> = {
  door: DoorOpen,
  window: AppWindow,
  opening: Square,
};

/** A name for a wall in a list: where it is and how long, not an id. */
export function wallLabel(wall: PresetWall, index: number): string {
  return `Wall ${index + 1}, ${(wallLengthMm(wall) / 1000).toFixed(2)} m`;
}

const smallButton =
  "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function WallInspector({
  document,
  floor,
  selectedWallId,
  onSelectWall,
  commit,
}: WallInspectorProps) {
  const walls = useMemo(() => wallsOnFloor(document, floor), [document, floor]);
  const selected = walls.find((wall) => wall.id === selectedWallId) ?? null;
  const thicknessM = selected ? wallThicknessM(document, selected) : 0;
  const openings = selected?.openings ?? [];
  const maxOpening = selected ? maxOpeningWidthMm(selected) : 0;

  /**
   * A new wall goes down the middle of the drawing, three metres long and clear
   * of the rooms' edges, already chosen so it can be dragged, turned or given a
   * door without hunting for it.
   */
  const addWallHere = () => {
    // Worked out from the document in hand rather than inside the reducer, so
    // the panel can open on the wall it has just asked for: a reducer runs on
    // the next render, by which time the click is over.
    const drawn = document.rooms.filter((room) => floorOf(room) === floor);
    const xs = drawn.flatMap((room) => [room.x, room.x + room.w]);
    const ys = drawn.flatMap((room) => [room.y, room.y + room.h]);
    const left = xs.length ? Math.min(...xs) : 0;
    const right = xs.length ? Math.max(...xs) : 6;
    const top = ys.length ? Math.min(...ys) : 0;
    const bottom = ys.length ? Math.max(...ys) : 5;
    const cx = Math.round(((left + right) / 2) * 20) / 20;
    const cy = Math.round(((top + bottom) / 2) * 20) / 20;
    const next = addWall(
      document,
      { x: cx, y: Math.max(top, cy - 1.5) },
      { x: cx, y: Math.min(bottom, cy + 1.5) },
      { floor },
    );
    const created = (next.partitions ?? []).filter(
      (wall) => !(document.partitions ?? []).some((old) => old.id === wall.id),
    );
    commit(() => next, "add wall");
    const wall = created[created.length - 1];
    if (wall) onSelectWall(wall.id);
  };

  return (
    <section
      id="studio-walls"
      aria-label="Walls"
      className="rounded-xl border border-border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <Wallpaper className="h-4 w-4" aria-hidden />
          Walls
        </h2>
        <button
          type="button"
          onClick={addWallHere}
          aria-label="Add a wall"
          className={smallButton}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add wall
        </button>
      </div>

      {walls.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          No walls drawn by hand yet. Add one, then drag it on the board, turn
          it, or hang a door or a window on it.
        </p>
      ) : (
        <ul className="mt-3 space-y-1">
          {walls.map((wall, index) => (
            <li key={wall.id}>
              <button
                type="button"
                onClick={() => onSelectWall(wall.id)}
                aria-pressed={wall.id === selectedWallId}
                className={`w-full rounded border px-2 py-1.5 text-left text-sm ${
                  wall.id === selectedWallId
                    ? "border-primary bg-primary/10 font-semibold"
                    : "border-border hover:bg-muted"
                }`}
              >
                {wallLabel(wall, index)}
                {wall.openings?.length ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    · {wall.openings.length} opening
                    {wall.openings.length === 1 ? "" : "s"}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="mt-4 space-y-3 border-t border-border pt-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                Length (m)
              </span>
              <DraftNumberField
                aria-label="Wall length"
                value={Math.round((wallLengthMm(selected) / 1000) * 100) / 100}
                min={WALL_MIN_LENGTH_M}
                max={WALL_MAX_LENGTH_M}
                step={0.05}
                decimals={2}
                onCommit={(typed) =>
                  commit(
                    (current) => setWallLength(current, selected.id, typed),
                    "wall length",
                  )
                }
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                Angle (degrees)
              </span>
              <DraftNumberField
                aria-label="Wall angle"
                value={Math.round(wallAngleDeg(selected))}
                min={-180}
                max={180}
                step={15}
                decimals={0}
                onCommit={(typed) =>
                  commit(
                    (current) =>
                      setWallAngle(current, selected.id, typed, {
                        snap: false,
                      }),
                    "wall angle",
                  )
                }
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                Thickness (mm)
              </span>
              <DraftNumberField
                aria-label="Wall thickness"
                value={Math.round(thicknessM * 1000)}
                min={WALL_MIN_THICKNESS_MM}
                max={WALL_MAX_THICKNESS_MM}
                step={10}
                decimals={0}
                onCommit={(typed) =>
                  commit(
                    (current) => setWallThickness(current, selected.id, typed),
                    "wall thickness",
                  )
                }
              />
            </label>
            <div className="flex items-end gap-1">
              <button
                type="button"
                aria-label="Turn the wall 90 degrees"
                className={smallButton}
                onClick={() =>
                  commit(
                    (current) => rotateWallBy(current, selected.id, 90),
                    "turn wall",
                  )
                }
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden />
                90°
              </button>
              <button
                type="button"
                aria-label="Turn the wall 15 degrees left"
                className={smallButton}
                onClick={() =>
                  commit(
                    (current) => rotateWallBy(current, selected.id, -15),
                    "turn wall",
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                15°
              </button>
              <button
                type="button"
                aria-label="Turn the wall 15 degrees right"
                className={smallButton}
                onClick={() =>
                  commit(
                    (current) => rotateWallBy(current, selected.id, 15),
                    "turn wall",
                  )
                }
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden />
                15°
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Openings on this wall
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {(["door", "window", "opening"] as WallOpeningCategory[]).map(
                (category) => {
                  const Icon = OPENING_ICONS[category];
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-label={`Add a ${OPENING_LABELS[category].toLowerCase()} to this wall`}
                      className={smallButton}
                      disabled={maxOpening < WALL_OPENING_MIN_MM}
                      onClick={() =>
                        commit(
                          (current) =>
                            addWallOpening(current, selected.id, { category }),
                          `add ${category}`,
                        )
                      }
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      {OPENING_LABELS[category]}
                    </button>
                  );
                },
              )}
            </div>
            {maxOpening < WALL_OPENING_MIN_MM && (
              <p className="mt-1 text-xs text-muted-foreground">
                This wall is too short to hold an opening with a pier at each
                end. Make it longer first.
              </p>
            )}

            {openings.length > 0 && (
              <ul className="mt-2 space-y-1">
                {openings.map((opening) => {
                  const widest = maxOpeningWidthMm(selected);
                  return (
                    <li
                      key={opening.id}
                      className="flex items-center gap-1 rounded border border-border px-2 py-1"
                    >
                      <span className="flex-1 text-xs">
                        {OPENING_LABELS[opening.category]} {opening.widthMm} mm
                      </span>
                      <label className="flex items-center gap-1 text-xs text-muted-foreground">
                        at
                        <DraftNumberField
                          aria-label={`Position of the ${opening.category} along the wall`}
                          value={opening.offsetMm}
                          min={50}
                          max={Math.max(50, widest - opening.widthMm + 50)}
                          step={50}
                          decimals={0}
                          className="w-16"
                          onCommit={(typed) =>
                            commit(
                              (current) =>
                                moveWallOpening(
                                  current,
                                  selected.id,
                                  opening.id,
                                  typed,
                                ),
                              "move opening",
                            )
                          }
                        />
                        mm
                      </label>
                      <button
                        type="button"
                        aria-label={`Remove the ${opening.category} from this wall`}
                        className={smallButton}
                        onClick={() =>
                          commit(
                            (current) =>
                              removeWallOpening(
                                current,
                                selected.id,
                                opening.id,
                              ),
                            "remove opening",
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <button
            type="button"
            aria-label="Delete this wall"
            className={`${smallButton} border-destructive/40 text-destructive hover:bg-destructive/10`}
            onClick={() => {
              commit(
                (current) => removeWall(current, selected.id),
                "delete wall",
              );
              onSelectWall(null);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            Delete wall
          </button>
        </div>
      )}
    </section>
  );
}
