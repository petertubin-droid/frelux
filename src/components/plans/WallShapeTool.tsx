/**
 * Reshape a stretch of the selected wall: shift it, bend it or curve it from
 * point A to point B.
 *
 * The points are picked on the board (a tap, or a finger slid along the wall
 * with the loupe showing where it is) or typed; the depth is typed or chosen
 * from the usual steps. The board draws the result dashed before anything
 * changes, and a reason is shown in place of Apply when it cannot be built.
 */
import { useMemo } from "react";
import { useLanguage } from "@/lib/i18n";
import { fill } from "@/lib/diaspora/display";
import {
  ArrowLeftRight,
  Crosshair,
  DoorOpen,
  Spline,
  Trash2,
  Waves,
  CornerDownRight,
} from "lucide-react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { smallButton, unitsFor } from "@/components/plans/WallInspector";
import {
  WALL_SHAPE_LABELS,
  planWallSection,
  shapeSideName,
  type WallShapeKind,
} from "@/lib/plans/wall-shape";
import { wallLengthMm, type PresetWall, type WallOpeningCategory } from "@/lib/plans/partition-walls";
import type { UnitSystem } from "@/lib/international/units-display";

export interface WallShapeDraft {
  wallId: string;
  kind: WallShapeKind;
  fromMm: number | null;
  toMm: number | null;
  /** Signed: positive to the wall's left-hand normal on the board. */
  depthMm: number;
  /** The board is taking taps for A and B. */
  picking: boolean;
}

export const DEFAULT_SHAPE_DEPTH_MM: Record<WallShapeKind, number> = {
  shift: 600,
  bend: 900,
  curve: 900,
};

const DEPTH_STEPS_MM = [300, 600, 900, 1200, 1800];

const KIND_ICONS = {
  shift: CornerDownRight,
  bend: Spline,
  curve: Waves,
} as const;

const KIND_HINTS: Record<WallShapeKind, string> = {
  shift:
    "Moves the stretch out square, with a return at each end: a recess or a nib.",
  bend: "Pushes the middle of the stretch out to a point: a splayed or angled wall.",
  curve:
    "Bows the stretch into an arc through A and B: a bay or a curved screen.",
};

/** A new draft for a wall, with the points still to pick. */
export function startShapeDraft(
  wallId: string,
  kind: WallShapeKind = "shift",
): WallShapeDraft {
  return {
    wallId,
    kind,
    fromMm: null,
    toMm: null,
    depthMm: DEFAULT_SHAPE_DEPTH_MM[kind],
    picking: true,
  };
}

/** The next draft after a point on the wall was picked on the board. */
export function shapeDraftWithPoint(
  draft: WallShapeDraft,
  offsetMm: number,
): WallShapeDraft {
  if (draft.fromMm === null || draft.toMm !== null) {
    return { ...draft, fromMm: offsetMm, toMm: null, picking: true };
  }
  // B picked: the board goes back to moving things.
  return { ...draft, toMm: offsetMm, picking: false };
}

/** The request the geometry takes, once both points are known. */
export function sectionRequestOf(draft: WallShapeDraft) {
  if (draft.fromMm === null || draft.toMm === null) return null;
  return {
    wallId: draft.wallId,
    kind: draft.kind,
    fromMm: draft.fromMm,
    toMm: draft.toMm,
    depthMm: draft.depthMm,
  };
}

/** The pieces to draw dashed on the board, or null while it cannot be built. */
export function shapePreview(
  wall: PresetWall | undefined,
  draft: WallShapeDraft | null,
) {
  const request = draft ? sectionRequestOf(draft) : null;
  if (!wall || !request) return null;
  const outcome = planWallSection(wall, request);
  return outcome.ok ? outcome.plan.pieces : null;
}

export interface WallShapeToolProps {
  wall: PresetWall;
  draft: WallShapeDraft | null;
  onDraftChange: (draft: WallShapeDraft | null) => void;
  onApply: (draft: WallShapeDraft) => void;
  onDeleteSpan?: (draft: WallShapeDraft) => void;
  onAddOpeningInSpan?: (
    draft: WallShapeDraft,
    category: WallOpeningCategory,
  ) => void;
  unitSystem?: UnitSystem;
  formatLength?: (metres: number) => string;
}

export function WallShapeTool({
  wall,
  draft,
  onDraftChange,
  onApply,
  onDeleteSpan,
  onAddOpeningInSpan,
  unitSystem = "metric",
  formatLength = (m) => `${m.toFixed(2)} m`,
}: WallShapeToolProps) {
  const { t } = useLanguage();
  const side = (value: 1 | -1) => t(shapeSideName(wall, value));
  // "Shift" alone already means a work shift elsewhere, so the shape names
  // have their own keys; English (or a missing entry) shows the plain label.
  const shapeName = (kind: WallShapeKind) => {
    const key = `wall shape: ${kind}`;
    const said = t(key);
    return said === key ? WALL_SHAPE_LABELS[kind] : said;
  };
  const u = unitsFor(unitSystem);
  const lengthMm = wallLengthMm(wall);
  const active = draft && draft.wallId === wall.id ? draft : null;
  const outcome = useMemo(() => {
    const request = active ? sectionRequestOf(active) : null;
    return request ? planWallSection(wall, request) : null;
  }, [wall, active]);

  if (!active) {
    return (
      <div data-wall-shape-tool="idle">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {t("Reshape a stretch")}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {(Object.keys(WALL_SHAPE_LABELS) as WallShapeKind[]).map((kind) => {
            const Icon = KIND_ICONS[kind];
            return (
              <button
                key={kind}
                type="button"
                className={smallButton}
                aria-label={fill(t("{shape} a stretch of this wall"), {
                  shape: shapeName(kind),
                })}
                onClick={() => onDraftChange(startShapeDraft(wall.id, kind))}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {shapeName(kind)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const set = (patch: Partial<WallShapeDraft>) =>
    onDraftChange({ ...active, ...patch });
  const sign: 1 | -1 = active.depthMm < 0 ? -1 : 1;
  const depthAbs = Math.abs(active.depthMm);
  const shortValue = (mm: number) =>
    Math.round(u.toShort(mm) * 10 ** u.shortDecimals) / 10 ** u.shortDecimals;
  const longValue = (mm: number) => Math.round(u.toLong(mm / 1000) * 100) / 100;
  const prompt =
    active.fromMm === null
      ? t("Tap the wall where the stretch starts (A).")
      : active.toMm === null
        ? t("Now tap where it ends (B).")
        : null;

  return (
    <section
      data-wall-shape-tool={active.kind}
      aria-label={fill(t("{shape} a stretch of this wall"), {
        shape: shapeName(active.kind),
      })}
      className="rounded-md border border-amber-300 bg-amber-50/60 p-2 dark:border-amber-700 dark:bg-amber-950/30"
    >
      <div
        role="radiogroup"
        aria-label={t("Reshape")}
        className="flex flex-wrap gap-1"
      >
        {(Object.keys(WALL_SHAPE_LABELS) as WallShapeKind[]).map((kind) => {
          const Icon = KIND_ICONS[kind];
          const on = kind === active.kind;
          return (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={on}
              className={`${smallButton} ${on ? "border-primary bg-primary/10 text-primary" : ""}`}
              onClick={() =>
                set({
                  kind,
                  depthMm: sign * DEFAULT_SHAPE_DEPTH_MM[kind],
                })
              }
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {shapeName(kind)}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {t(KIND_HINTS[active.kind])}
      </p>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-pressed={active.picking}
          className={`${smallButton} ${active.picking ? "border-primary bg-primary/10 text-primary" : ""}`}
          onClick={() =>
            set(
              active.picking
                ? { picking: false }
                : { picking: true, fromMm: null, toMm: null },
            )
          }
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden />
          {active.picking
            ? t("Picking on the board…")
            : t("Pick A and B on the board")}
        </button>
      </div>
      {prompt && active.picking && (
        <p
          role="status"
          className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          {prompt}{" "}
          {t(
            "Slide your finger along the wall to fine-tune; it is placed when you lift.",
          )}
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {fill(t("A from start ({unit})"), { unit: u.long })}
          </span>
          <DraftNumberField
            aria-label={t("Stretch starts at")}
            value={active.fromMm === null ? 0 : longValue(active.fromMm)}
            min={0}
            max={longValue(lengthMm)}
            step={u.longStep}
            decimals={u.longDecimals}
            onCommit={(typed) =>
              set({
                fromMm: Math.round(u.fromLong(typed) * 1000),
                toMm: active.toMm ?? lengthMm,
                picking: false,
              })
            }
          />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {fill(t("B from start ({unit})"), { unit: u.long })}
          </span>
          <DraftNumberField
            aria-label={t("Stretch ends at")}
            value={
              active.toMm === null
                ? longValue(lengthMm)
                : longValue(active.toMm)
            }
            min={0}
            max={longValue(lengthMm)}
            step={u.longStep}
            decimals={u.longDecimals}
            onCommit={(typed) =>
              set({
                toMm: Math.round(u.fromLong(typed) * 1000),
                fromMm: active.fromMm ?? 0,
                picking: false,
              })
            }
          />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {active.kind === "shift" ? t("Move by") : t("Depth")} ({u.short})
          </span>
          <DraftNumberField
            aria-label={
              active.kind === "shift"
                ? t("Move the stretch by")
                : t("Depth at the middle")
            }
            value={shortValue(depthAbs)}
            min={shortValue(50)}
            max={shortValue(20000)}
            step={u.shortStep}
            decimals={u.shortDecimals}
            onCommit={(typed) =>
              set({ depthMm: sign * Math.round(u.fromShort(typed)) })
            }
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            className={smallButton}
            aria-label={fill(t("Push {side}; switch to {other}"), {
              side: side(sign),
              other: side(sign === 1 ? -1 : 1),
            })}
            onClick={() => set({ depthMm: -active.depthMm })}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden />
            {fill(t("Push {side}"), { side: side(sign) })}
          </button>
        </div>
      </div>
      <div
        className="mt-1 flex flex-wrap gap-1"
        aria-label={t("Common depths")}
      >
        {DEPTH_STEPS_MM.map((mm) => (
          <button
            key={mm}
            type="button"
            aria-pressed={depthAbs === mm}
            className={`${smallButton} px-1.5 py-0.5 ${depthAbs === mm ? "border-primary text-primary" : ""}`}
            onClick={() => set({ depthMm: sign * mm })}
          >
            {formatLength(mm / 1000)}
          </button>
        ))}
      </div>

      {outcome && !outcome.ok && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {outcome.reason}
        </p>
      )}
      {outcome && outcome.ok && (
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {fill(
            t(
              "{stretch} stretch · {pieces} wall pieces · wall length {before} → {after}",
            ),
            {
              stretch: formatLength(
                (outcome.plan.toMm - outcome.plan.fromMm) / 1000,
              ),
              pieces: outcome.plan.pieces.length,
              before: formatLength(lengthMm / 1000),
              after: formatLength(outcome.plan.lengthMm / 1000),
            },
          )}
        </p>
      )}
      {(onDeleteSpan || onAddOpeningInSpan) &&
        active.fromMm !== null &&
        active.toMm !== null &&
        Math.abs(active.toMm - active.fromMm) >= 50 && (
          <div
            data-wall-span-actions
            className="mt-2 flex flex-wrap gap-1 border-t border-amber-300/70 pt-2 dark:border-amber-700/70"
          >
            <span className="w-full text-[11px] font-medium text-muted-foreground">
              {t("Or for the marked stretch (A to B):")}
            </span>
            {onDeleteSpan && (
              <button
                type="button"
                data-testid="delete-wall-span"
                className={`${smallButton} border-destructive/40 text-destructive hover:bg-destructive/10`}
                onClick={() => onDeleteSpan(active)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                {t("Delete stretch")}
              </button>
            )}
            {onAddOpeningInSpan && (
              <>
                <button
                  type="button"
                  data-testid="span-add-door"
                  className={smallButton}
                  onClick={() => onAddOpeningInSpan(active, "door")}
                >
                  <DoorOpen className="h-3.5 w-3.5" aria-hidden />
                  {t("Door in stretch")}
                </button>
                <button
                  type="button"
                  data-testid="span-add-window"
                  className={smallButton}
                  onClick={() => onAddOpeningInSpan(active, "window")}
                >
                  <DoorOpen className="h-3.5 w-3.5" aria-hidden />
                  {t("Window in stretch")}
                </button>
                <button
                  type="button"
                  data-testid="span-add-opening"
                  className={smallButton}
                  onClick={() => onAddOpeningInSpan(active, "opening")}
                >
                  <DoorOpen className="h-3.5 w-3.5" aria-hidden />
                  {t("Opening in stretch")}
                </button>
              </>
            )}
          </div>
        )}
      <div className="mt-2 flex gap-1">
        <button
          type="button"
          className={`${smallButton} border-primary bg-primary text-primary-foreground hover:bg-primary/90`}
          disabled={!outcome || !outcome.ok}
          onClick={() => onApply(active)}
        >
          {fill(t("Apply {shape}"), {
            shape: shapeName(active.kind).toLowerCase(),
          })}
        </button>
        <button
          type="button"
          className={smallButton}
          onClick={() => onDraftChange(null)}
        >
          {t("Cancel")}
        </button>
      </div>
    </section>
  );
}
