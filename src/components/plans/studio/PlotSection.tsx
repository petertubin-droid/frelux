/**
 * The plot the plan must fit and what the walls are built from. Moved out of src/pages/PlanStudio.tsx.
 */
import { drawerSectionClass } from "@/lib/plans/board-view";
import PlotInset from "@/components/plans/PlotInset";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import {
  metresToInput,
  type UnitSystem,
} from "@/lib/international/units-display";
import { lengthReadout } from "@/components/plans/studio/studio-helpers";
import {
  DEFAULT_SETBACKS,
  type PresetDocument,
  type PresetPlot,
  type PlotPreset,
  type PresetWalls,
} from "@/lib/plans/preset-document";
import { type BoardView } from "@/lib/plans/use-board-view";
import {
  marketWallsFor,
  wallThicknessOptions,
} from "@/lib/plans/market-drawing-defaults";

export interface PlotSectionProps {
  boardView: BoardView;
  buildable: { x: number; y: number; w: number; h: number } | null;
  choosePlot: (key: string) => void;
  document: PresetDocument;
  fit: {
    plot: PresetPlot;
    buildable: { x: number; y: number; w: number; h: number };
    overhang: { left: number; right: number; top: number; bottom: number };
    spare: { width: number; depth: number };
    fits: boolean;
  } | null;
  plot: PresetPlot | null;
  plotPresets: PlotPreset[];
  setPlotField: (field: keyof PresetPlot, typed: number) => void;
  setWallThickness: (
    field: "externalThicknessMm" | "internalThicknessMm",
    thicknessMm: number,
  ) => void;
  unitLabel: "m" | "ft";
  unitSystem: UnitSystem;
  walls: PresetWalls;
  /** The visitor's market; the drawing's own market wins when it has one. */
  marketCode?: string;
}

export function PlotSection({
  boardView,
  buildable,
  choosePlot,
  document,
  fit,
  plot,
  plotPresets,
  setPlotField,
  setWallThickness,
  unitLabel,
  unitSystem,
  walls,
  marketCode,
}: PlotSectionProps) {
  const wallMarket = document.marketCode || marketCode || "NG";
  const externalOptions = wallThicknessOptions(
    wallMarket,
    "external",
    walls.externalThicknessMm,
  );
  const internalOptions = wallThicknessOptions(
    wallMarket,
    "internal",
    walls.internalThicknessMm,
  );
  const localWalls = marketWallsFor(wallMarket);
  return (
    <section
      id="studio-plot"
      data-tutorial="plot"
      aria-label="Plot and walls"
      className={drawerSectionClass(boardView.viewport)}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Plot and walls
      </h2>
      <div className="mt-3 space-y-3">
        <PlotInset plan={document} />
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            Plot
          </span>
          <select
            aria-label="Plot size"
            value={plot?.presetKey ?? (plot ? "custom" : "none")}
            onChange={(event) => choosePlot(event.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="none">No plot (check the plan alone)</option>
            {plotPresets.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label}
              </option>
            ))}
            <option value="custom">
              {plotPresets.length > 0
                ? "Custom plot (enter your own size)"
                : "My plot (enter its surveyed size)"}
            </option>
          </select>
        </label>

        {plot && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["widthM", `Plot width (${unitLabel})`],
                  ["depthM", `Plot depth (${unitLabel})`],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="block">
                  <span className="text-[11px] uppercase text-muted-foreground">
                    {label}
                  </span>
                  <DraftNumberField
                    min={1}
                    max={unitSystem === "imperial" ? 660 : 200}
                    decimals={2}
                    value={metresToInput(plot[field], unitSystem)}
                    aria-label={label}
                    onCommit={(next) => setPlotField(field, next)}
                    className="w-full rounded border border-border bg-background px-2 py-1 text-sm tabular-nums"
                  />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["frontSetbackM", "Front"],
                  ["sideSetbackM", "Side"],
                  ["rearSetbackM", "Rear"],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="block">
                  <span className="text-[11px] uppercase text-muted-foreground">
                    {label} ({unitLabel})
                  </span>
                  <DraftNumberField
                    min={0}
                    max={unitSystem === "imperial" ? 98 : 30}
                    decimals={2}
                    value={metresToInput(plot[field], unitSystem)}
                    aria-label={`${label} setback`}
                    onCommit={(next) => setPlotField(field, next)}
                    className="w-full rounded border border-border bg-background px-2 py-1 text-sm tabular-nums"
                  />
                </label>
              ))}
            </div>

            {fit && !fit.fits && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive"
              >
                {[
                  fit.overhang.right > 0
                    ? `${lengthReadout(fit.overhang.right)} too wide`
                    : null,
                  fit.overhang.bottom > 0
                    ? `${lengthReadout(fit.overhang.bottom)} too deep`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" and ")}{" "}
                for the buildable area. Shrink the building, reduce a setback or
                enlarge the plot.
              </p>
            )}
            {plot && !buildable && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive"
              >
                The setbacks leave no buildable area on this plot. Reduce a
                setback or enter a larger plot.
              </p>
            )}
            {buildable && fit?.fits && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2 text-xs text-emerald-800 dark:text-emerald-300">
                Fits, with {lengthReadout(fit.spare.width)} of width and{" "}
                {lengthReadout(fit.spare.depth)} of depth to spare.
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              Setbacks start at {lengthReadout(DEFAULT_SETBACKS.frontSetbackM)}{" "}
              front and {lengthReadout(DEFAULT_SETBACKS.sideSetbackM)} side and
              rear. Your planning authority sets the real values, so enter
              theirs.
            </p>
          </>
        )}

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <label className="block">
            <span className="text-[11px] uppercase text-muted-foreground">
              External wall
            </span>
            <select
              aria-label="External wall thickness"
              value={walls.externalThicknessMm}
              onChange={(event) =>
                setWallThickness(
                  "externalThicknessMm",
                  Number(event.target.value),
                )
              }
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
            >
              {externalOptions.map((preset) => (
                <option key={preset.key} value={preset.thicknessMm}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] uppercase text-muted-foreground">
              Partitions
            </span>
            <select
              aria-label="Internal wall thickness"
              value={walls.internalThicknessMm}
              onChange={(event) =>
                setWallThickness(
                  "internalThicknessMm",
                  Number(event.target.value),
                )
              }
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
            >
              {internalOptions.map((preset) => (
                <option key={preset.key} value={preset.thicknessMm}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-[11px] text-muted-foreground">
          New drawings start with this market&apos;s usual walls: a{" "}
          {localWalls.externalThicknessMm} mm outer wall and{" "}
          {localWalls.internalThicknessMm} mm partitions. The block count
          follows the thickness you choose and assumes a masonry building.
        </p>
      </div>
    </section>
  );
}
