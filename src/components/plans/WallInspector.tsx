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
import { useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { fill } from "@/lib/diaspora/display";
import {
  AppWindow,
  Waves,
  DoorOpen,
  Link2,
  PenLine,
  Plus,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Wallpaper,
} from "lucide-react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import {
  WallShapeTool,
  sectionRequestOf,
  type WallShapeDraft,
} from "@/components/plans/WallShapeTool";
import {
  WALL_SECTION_MIN_BEND_MM,
  WALL_SHAPE_LABELS,
  addOpeningInWallSection,
  deleteWallSection,
  reshapeWallSection,
  shapeOf,
  straightenShape,
  wallsInShape,
} from "@/lib/plans/wall-shape";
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
  setWallHeight,
  setWallLength,
  setWallOpeningWidth,
  setWallThickness,
  joinWallWithNeighbours,
  wallsInLine,
  wallAngleDeg,
  wallLengthMm,
  wallRunLengthM,
  wallThicknessM,
  wallsOnFloor,
  type PresetWall,
  type WallOpeningCategory,
} from "@/lib/plans/partition-walls";
import { floorOf, type PresetDocument } from "@/lib/plans/preset-document";
import {
  CONVERSIONS,
  type UnitSystem,
} from "@/lib/international/units-display";

/**
 * Lengths in the visitor's own units. A wall is metres and its thickness and
 * openings millimetres in the document; a visitor in a feet market types and
 * reads feet and inches, never a metre figure under a feet label.
 */
export function unitsFor(system: UnitSystem) {
  const imperial = system === "imperial";
  return {
    long: imperial ? "ft" : "m",
    short: imperial ? "in" : "mm",
    toLong: (m: number) => (imperial ? m * CONVERSIONS.M_TO_FT : m),
    fromLong: (v: number) => (imperial ? v / CONVERSIONS.M_TO_FT : v),
    toShort: (mm: number) => (imperial ? mm * CONVERSIONS.MM_TO_IN : mm),
    fromShort: (v: number) => (imperial ? v / CONVERSIONS.MM_TO_IN : v),
    longDecimals: 2,
    shortDecimals: imperial ? 1 : 0,
    longStep: imperial ? 0.5 : 0.05,
    shortStep: imperial ? 0.5 : 10,
  };
}

export interface WallInspectorProps {
  document: PresetDocument;
  floor: number;
  selectedWallId: string | null;
  onSelectWall: (wallId: string | null) => void;
  /** The visitor's unit system; metric when absent. */
  unitSystem?: UnitSystem;
  /** Draw mode on the board, and the switch for it. */
  drawingWall?: boolean;
  onToggleDrawWall?: () => void;
  /** Curved-wall draw mode on the board, and the switch for it. */
  drawingCurve?: boolean;
  onToggleDrawCurvedWall?: () => void;
  /** Every change goes through the page, which records it for undo. */
  commit: (
    next: (current: PresetDocument) => PresetDocument,
    label?: string,
  ) => void;
  /** Reshaping a stretch of the selected wall: the draft the board shows. */
  shapeDraft?: WallShapeDraft | null;
  onShapeDraftChange?: (draft: WallShapeDraft | null) => void;
  /** Lengths in the visitor's own units, for the reshape summary. */
  formatLength?: (metres: number) => string;
}

const OPENING_LABELS: Record<WallOpeningCategory, string> = {
  door: "Door",
  window: "Window",
  opening: "Opening",
};

const ADD_OPENING_LABELS: Record<WallOpeningCategory, string> = {
  door: "Add a door to this wall",
  window: "Add a window to this wall",
  opening: "Add an opening to this wall",
};

const OPENING_ICONS: Record<WallOpeningCategory, typeof DoorOpen> = {
  door: DoorOpen,
  window: AppWindow,
  opening: Square,
};

/** A name for a wall in a list: where it is and how long, not an id. */
export function wallLabel(
  wall: PresetWall,
  index: number,
  system: UnitSystem = "metric",
  t: (key: string) => string = (key) => key,
): string {
  const u = unitsFor(system);
  return fill(t("Wall {n}, {length} {unit}"), {
    n: index + 1,
    length: u.toLong(wallRunLengthM(wall)).toFixed(2),
    unit: u.long,
  });
}

export const smallButton =
  "inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function WallInspector({
  document,
  floor,
  selectedWallId,
  onSelectWall,
  unitSystem = "metric",
  drawingWall = false,
  onToggleDrawWall,
  drawingCurve = false,
  onToggleDrawCurvedWall,
  commit,
  shapeDraft = null,
  onShapeDraftChange,
  formatLength,
}: WallInspectorProps) {
  const { t } = useLanguage();
  const [shapeMessage, setShapeMessage] = useState<string | null>(null);
  const u = unitsFor(unitSystem);
  const ceilingM = Math.max(
    0,
    ...document.rooms
      .filter((room) => floorOf(room) === floor)
      .map((room) => room.ceilingM),
  );
  const walls = useMemo(() => wallsOnFloor(document, floor), [document, floor]);
  const selected = walls.find((wall) => wall.id === selectedWallId) ?? null;
  // A wall drawn in two passes, or a nib that ends where a longer screen
  // begins, is one wall to the person building it. The inspector offers the
  // join only when there is a wall in line to join with.
  const inLinePartner = selected
    ? (walls.find(
        (wall) => wall.id !== selected.id && wallsInLine(selected, wall),
      ) ?? null)
    : null;
  // What the last join did, so a dropped opening is said out loud rather than
  // disappearing when the walls become one.
  const [joinNote, setJoinNote] = useState<string | null>(null);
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
      data-tutorial="walls"
      aria-label={t("Walls")}
      className="rounded-xl border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
          <Wallpaper className="h-3.5 w-3.5" aria-hidden />
          {t("Walls")}
        </h2>
        {/* These buttons are named by their visible words ("Draw wall",
            "Add wall"), so voice-control users can say what they see; the
            pressed state tells a screen reader when drawing is on. */}
        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleDrawWall && (
            <button
              type="button"
              onClick={onToggleDrawWall}
              aria-pressed={drawingWall && !drawingCurve}
              className={`${smallButton} shrink-0 whitespace-nowrap ${
                drawingWall && !drawingCurve
                  ? "border-primary bg-primary/10 text-primary"
                  : ""
              }`}
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden />
              {drawingWall && !drawingCurve ? t("Drawing…") : t("Draw wall")}
            </button>
          )}
          {onToggleDrawCurvedWall && (
            <button
              type="button"
              onClick={onToggleDrawCurvedWall}
              aria-pressed={drawingWall && drawingCurve}
              className={`${smallButton} shrink-0 whitespace-nowrap ${
                drawingWall && drawingCurve
                  ? "border-primary bg-primary/10 text-primary"
                  : ""
              }`}
            >
              <Waves className="h-3.5 w-3.5" aria-hidden />
              {drawingWall && drawingCurve ? t("Curving…") : t("Draw curve")}
            </button>
          )}
          <button
            type="button"
            onClick={addWallHere}
            className={`${smallButton} shrink-0 whitespace-nowrap`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t("Add wall")}
          </button>
        </div>
      </div>
      {drawingWall && (
        <p role="status" className="mt-2 text-xs text-primary">
          {t(
            "Press on the board where the wall starts and drag to where it ends. It runs along the grid; hold Shift for an angle. Esc stops drawing.",
          )}
        </p>
      )}

      {walls.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "No walls drawn by hand yet. Add one, then drag it on the board, turn it, or hang a door or a window on it.",
          )}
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
                {wallLabel(wall, index, unitSystem, t)}
                {wall.openings?.length ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    ·{" "}
                    {wall.openings.length === 1
                      ? t("1 opening")
                      : fill(t("{count} openings"), {
                          count: wall.openings.length,
                        })}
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
                {t("Length")} ({u.long})
              </span>
              <DraftNumberField
                aria-label={t("Wall length")}
                value={
                  Math.round(u.toLong(wallLengthMm(selected) / 1000) * 100) /
                  100
                }
                min={Math.floor(u.toLong(WALL_MIN_LENGTH_M) * 100) / 100}
                max={Math.ceil(u.toLong(WALL_MAX_LENGTH_M) * 100) / 100}
                step={u.longStep}
                decimals={u.longDecimals}
                onCommit={(typed) =>
                  commit(
                    (current) =>
                      setWallLength(current, selected.id, u.fromLong(typed)),
                    "wall length",
                  )
                }
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                {t("Angle (degrees)")}
              </span>
              <DraftNumberField
                aria-label={t("Wall angle")}
                value={Math.round(wallAngleDeg(selected))}
                // The same 0 to 360 range the wall's angle is stored in: the
                // old -180 to 180 range clamped a 270° wall to 180° on blur
                // (audit 2026-12-15, item 19).
                min={0}
                max={360}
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
                {t("Thickness")} ({u.short})
              </span>
              <DraftNumberField
                aria-label={t("Wall thickness")}
                value={
                  Math.round(
                    u.toShort(thicknessM * 1000) * 10 ** u.shortDecimals,
                  ) /
                  10 ** u.shortDecimals
                }
                min={Math.floor(u.toShort(WALL_MIN_THICKNESS_MM) * 10) / 10}
                max={Math.ceil(u.toShort(WALL_MAX_THICKNESS_MM) * 10) / 10}
                step={u.shortStep}
                decimals={u.shortDecimals}
                onCommit={(typed) =>
                  commit(
                    (current) =>
                      setWallThickness(
                        current,
                        selected.id,
                        Math.round(u.fromShort(typed)),
                      ),
                    "wall thickness",
                  )
                }
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                {t("Height")} ({u.long})
              </span>
              <DraftNumberField
                aria-label={t("Wall height")}
                aria-describedby={`wall-height-note-${selected.id}`}
                value={
                  Math.round(
                    u.toLong(
                      selected.heightMm && selected.heightMm > 0
                        ? selected.heightMm / 1000
                        : ceilingM,
                    ) * 100,
                  ) / 100
                }
                min={Math.floor(u.toLong(0.3) * 100) / 100}
                max={Math.ceil(u.toLong(Math.max(ceilingM, 6)) * 100) / 100}
                step={u.longStep}
                decimals={u.longDecimals}
                onCommit={(typed) =>
                  commit(
                    (current) =>
                      setWallHeight(
                        current,
                        selected.id,
                        // The ceiling typed back in means full height again,
                        // so the wall follows the ceiling if that changes.
                        Math.abs(u.fromLong(typed) - ceilingM) < 0.005
                          ? null
                          : Math.round(u.fromLong(typed) * 1000),
                      ),
                    "wall height",
                  )
                }
              />
              <span
                id={`wall-height-note-${selected.id}`}
                className="mt-0.5 block text-[11px] text-muted-foreground"
              >
                {selected.heightMm && selected.heightMm > 0
                  ? t("A low wall: priced at this height.")
                  : t("Full height, up to the ceiling.")}
              </span>
            </label>
            <div className="flex items-end gap-1">
              <button
                type="button"
                aria-label={t("Turn the wall 90 degrees")}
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
                aria-label={t("Turn the wall 15 degrees left")}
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
                aria-label={t("Turn the wall 15 degrees right")}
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

          {!shapeOf(selected) &&
            !selected.sagittaMm &&
            wallLengthMm(selected) >= WALL_SECTION_MIN_BEND_MM && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-testid="curve-whole-wall"
                  className={smallButton}
                  onClick={() => {
                    const lenMm = wallLengthMm(selected);
                    const maxDepth = Math.max(
                      50,
                      Math.floor(lenMm / 2 / 50) * 50 - 50,
                    );
                    const depthMm = Math.min(600, maxDepth);
                    const result = reshapeWallSection(document, {
                      wallId: selected.id,
                      kind: "curve",
                      fromMm: 0,
                      toMm: lenMm,
                      depthMm,
                    });
                    if (!result.ok) {
                      setShapeMessage(t(result.reason));
                      return;
                    }
                    setShapeMessage(null);
                    commit(() => result.document, "curve wall");
                    const shaped =
                      (result.document.partitions ?? []).find(
                        (entry) =>
                          result.wallIds.includes(entry.id) && shapeOf(entry),
                      )?.id ?? result.wallIds[0];
                    if (shaped) onSelectWall(shaped);
                  }}
                >
                  <Waves className="h-3.5 w-3.5" aria-hidden />
                  {t("Curve whole wall")}
                </button>
              </div>
            )}
          {onShapeDraftChange && (
            <WallShapeTool
              wall={selected}
              draft={shapeDraft}
              onDraftChange={(next) => {
                setShapeMessage(null);
                onShapeDraftChange(next);
              }}
              unitSystem={unitSystem}
              formatLength={formatLength}
              onApply={(draft) => {
                // Worked out on the drawing in front of the visitor, so a
                // refusal can be said at once rather than lost in the history.
                const request = sectionRequestOf(draft);
                if (!request) return;
                const result = reshapeWallSection(document, request);
                if (!result.ok) {
                  setShapeMessage(t(result.reason));
                  return;
                }
                commit(() => result.document, `${draft.kind} wall`);
                onShapeDraftChange(null);
                // The reshaped stretch stays in hand, so Straighten is a tap away.
                const shaped =
                  (result.document.partitions ?? []).find(
                    (entry) =>
                      result.wallIds.includes(entry.id) && shapeOf(entry),
                  )?.id ?? result.wallIds[0];
                if (shaped) onSelectWall(shaped);
              }}
              onDeleteSpan={(draft) => {
                if (draft.fromMm === null || draft.toMm === null) return;
                const result = deleteWallSection(document, {
                  wallId: draft.wallId,
                  fromMm: draft.fromMm,
                  toMm: draft.toMm,
                });
                if (!result.ok) {
                  setShapeMessage(
                    t(result.reason ?? "Could not delete that stretch."),
                  );
                  return;
                }
                setShapeMessage(null);
                commit(() => result.document, "delete wall stretch");
                onShapeDraftChange(null);
                onSelectWall(result.wallIds[0] ?? null);
              }}
              onAddOpeningInSpan={(draft, category) => {
                if (draft.fromMm === null || draft.toMm === null) return;
                const result = addOpeningInWallSection(document, {
                  wallId: draft.wallId,
                  fromMm: draft.fromMm,
                  toMm: draft.toMm,
                  category,
                });
                if (!result.ok) {
                  setShapeMessage(
                    t(result.reason ?? "Could not add an opening there."),
                  );
                  return;
                }
                setShapeMessage(null);
                commit(
                  () => result.document,
                  `add ${category} in wall stretch`,
                );
                onShapeDraftChange(null);
              }}
            />
          )}
          {(() => {
            const tag = shapeOf(selected);
            if (!tag) return null;
            const count = wallsInShape(document, tag.group).length;
            return (
              <div data-wall-shape-group={tag.group} className="text-xs">
                <p className="text-muted-foreground">
                  {fill(
                    count === 1
                      ? t("Part of a {shape} ({count} piece).")
                      : t("Part of a {shape} ({count} pieces)."),
                    {
                      shape: (t(`wall shape: ${tag.kind}`) ===
                      `wall shape: ${tag.kind}`
                        ? WALL_SHAPE_LABELS[tag.kind]
                        : t(`wall shape: ${tag.kind}`)
                      ).toLowerCase(),
                      count,
                    },
                  )}
                </p>
                <button
                  type="button"
                  className={`${smallButton} mt-1`}
                  onClick={() => {
                    const result = straightenShape(document, tag.group);
                    if (!result.ok) {
                      setShapeMessage(t(result.reason));
                      return;
                    }
                    setShapeMessage(null);
                    commit(() => result.document, "straighten wall");
                    onSelectWall(result.wallIds[0] ?? null);
                  }}
                >
                  {t("Straighten")}
                </button>
              </div>
            );
          })()}
          {shapeMessage && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {shapeMessage}
            </p>
          )}

          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t("Openings on this wall")}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {(["door", "window", "opening"] as WallOpeningCategory[]).map(
                (category) => {
                  const Icon = OPENING_ICONS[category];
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-label={t(ADD_OPENING_LABELS[category])}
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
                      {t(OPENING_LABELS[category])}
                    </button>
                  );
                },
              )}
            </div>
            {maxOpening < WALL_OPENING_MIN_MM && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  "This wall is too short to hold an opening with a pier at each end. Make it longer first.",
                )}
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
                      <span className="text-xs">
                        {t(OPENING_LABELS[opening.category])}
                      </span>
                      <label className="flex items-center gap-1 text-xs text-muted-foreground">
                        <DraftNumberField
                          aria-label={t(`Width of the ${opening.category}`)}
                          value={
                            Math.round(
                              u.toShort(opening.widthMm) *
                                10 ** u.shortDecimals,
                            ) /
                            10 ** u.shortDecimals
                          }
                          min={
                            Math.floor(u.toShort(WALL_OPENING_MIN_MM) * 10) / 10
                          }
                          max={Math.max(
                            Math.ceil(u.toShort(WALL_OPENING_MIN_MM) * 10) / 10,
                            Math.floor(u.toShort(widest) * 10) / 10,
                          )}
                          step={u.shortStep}
                          decimals={u.shortDecimals}
                          className="w-16"
                          onCommit={(typed) =>
                            commit(
                              (current) =>
                                setWallOpeningWidth(
                                  current,
                                  selected.id,
                                  opening.id,
                                  Math.round(u.fromShort(typed)),
                                ),
                              "opening width",
                            )
                          }
                        />
                        {fill(t("{unit} wide"), { unit: u.short })}
                      </label>
                      <label className="flex flex-1 items-center gap-1 text-xs text-muted-foreground">
                        {t("at")}
                        <DraftNumberField
                          aria-label={t(
                            `Position of the ${opening.category} along the wall`,
                          )}
                          value={
                            Math.round(
                              u.toShort(opening.offsetMm) *
                                10 ** u.shortDecimals,
                            ) /
                            10 ** u.shortDecimals
                          }
                          min={Math.floor(u.toShort(50) * 10) / 10}
                          max={Math.max(
                            Math.ceil(u.toShort(50) * 10) / 10,
                            Math.ceil(
                              u.toShort(widest - opening.widthMm + 50) * 10,
                            ) / 10,
                          )}
                          step={u.shortStep}
                          decimals={u.shortDecimals}
                          className="w-16"
                          onCommit={(typed) =>
                            commit(
                              (current) =>
                                moveWallOpening(
                                  current,
                                  selected.id,
                                  opening.id,
                                  Math.round(u.fromShort(typed)),
                                ),
                              "move opening",
                            )
                          }
                        />
                        {u.short}
                      </label>
                      <button
                        type="button"
                        aria-label={t(
                          `Remove the ${opening.category} from this wall`,
                        )}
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

          {inLinePartner ? (
            <button
              type="button"
              aria-label={t("Join the walls that sit in line")}
              className={`${smallButton} border-primary/40 text-primary hover:bg-primary/10`}
              onClick={() => {
                // Only the selected wall's own run: selecting one screen does
                // not authorise joining every pair on the floor.
                const id = selected.id;
                const report = joinWallWithNeighbours(document, id);
                commit(
                  (current) => joinWallWithNeighbours(current, id).document,
                  "join walls",
                );
                const walls = report.joined.length + 1;
                const dropped = report.joined.reduce(
                  (total, join) => total + (join.droppedOpenings ?? 0),
                  0,
                );
                setJoinNote(
                  report.joined.length === 0
                    ? t("No wall in line could be joined.")
                    : fill(t("Joined {count} walls into one."), {
                        count: walls,
                      }) +
                        (dropped > 0
                          ? " " +
                            (dropped === 1
                              ? t(
                                  "1 opening did not fit on the joined wall and was dropped.",
                                )
                              : fill(
                                  t(
                                    "{count} openings did not fit on the joined wall and were dropped.",
                                  ),
                                  { count: dropped },
                                ))
                          : ""),
                );
              }}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden />
              {t("Join walls in line")}
            </button>
          ) : null}

          {joinNote ? (
            <p role="status" className="text-xs text-muted-foreground">
              {joinNote}
            </p>
          ) : null}

          <button
            type="button"
            aria-label={t("Delete this wall")}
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
            {t("Delete wall")}
          </button>
        </div>
      )}
    </section>
  );
}
