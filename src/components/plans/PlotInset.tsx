/**
 * The site plan inset: the plot, the setbacks and the building on them.
 *
 * The drafting board draws the building, not the land, and drawing a 30 m plot
 * around an 8 m house on the same board would either shrink the house to
 * nothing or lie about the scale. So the land gets its own small drawing, to its
 * own scale, beside the controls: the plot outline, the buildable rectangle the
 * setbacks leave, and the building's footprint where it actually sits.
 */
import {
  formatLength,
  getStoredUnitSystem,
} from "@/lib/international/units-display";
import {
  buildableArea,
  plotOf,
  plotFit,
  type PresetDocument,
} from "@/lib/plans/preset-document";

const W = 260;
const H = 170;
const PAD = 10;

/** A length in the visitor's units, two decimals in metres. */
function len(metres: number): string {
  const system = getStoredUnitSystem();
  return system === "imperial"
    ? formatLength(metres, system)
    : `${metres.toFixed(2)} m`;
}

export default function PlotInset({ plan }: { plan: PresetDocument }) {
  const plot = plotOf(plan);
  const buildable = buildableArea(plan);

  if (!plot) {
    return (
      <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
        No plot chosen. Pick one to check the plan against its setbacks.
      </p>
    );
  }

  const scale = Math.min(
    (W - PAD * 2) / plot.widthM,
    (H - PAD * 2) / plot.depthM,
  );
  const drawnW = plot.widthM * scale;
  const drawnH = plot.depthM * scale;
  // Centre the plot in the box.
  const originX = (W - drawnW) / 2;
  const originY = (H - drawnH) / 2;

  // The building sits at the top-left corner of its buildable area: the
  // drawing's origin is the building, not the plot, so its extent is drawn from
  // that corner whatever coordinates its first room happens to have. This is
  // the same reading plotFit uses, so the picture and the verdict agree.
  const rooms = plan.rooms;
  const building =
    rooms.length > 0
      ? {
          x: Math.min(...rooms.map((room) => room.x)),
          y: Math.min(...rooms.map((room) => room.y)),
          w:
            Math.max(...rooms.map((room) => room.x + room.w)) -
            Math.min(...rooms.map((room) => room.x)),
          d:
            Math.max(...rooms.map((room) => room.y + room.h)) -
            Math.min(...rooms.map((room) => room.y)),
        }
      : null;

  const fit = plotFit(plan);
  const breaching = fit ? !fit.fits : false;

  return (
    <figure className="space-y-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Site plan: a ${plot.widthM.toFixed(2)} by ${plot.depthM.toFixed(2)} metre plot with setbacks, and the building footprint on it`}
        className="w-full rounded-lg border border-border bg-muted/20"
      >
        {/* The plot itself. */}
        <rect
          x={originX}
          y={originY}
          width={drawnW}
          height={drawnH}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          className="text-foreground/60"
        />

        {/* The buildable rectangle the setbacks leave. */}
        {buildable && (
          <rect
            x={originX + buildable.x * scale}
            y={originY + buildable.y * scale}
            width={buildable.w * scale}
            height={buildable.h * scale}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="4 3"
            className="text-primary/70"
          />
        )}

        {/* The building, where it sits. */}
        {building && buildable && (
          <rect
            x={originX + buildable.x * scale}
            y={originY + buildable.y * scale}
            width={building.w * scale}
            height={building.d * scale}
            fill="currentColor"
            className={breaching ? "text-destructive/40" : "text-primary/35"}
          />
        )}

        {/* The road side, so the front setback reads as the front. */}
        <text
          x={originX + drawnW / 2}
          y={originY + drawnH + 9}
          textAnchor="middle"
          className="fill-muted-foreground"
          fontSize={7}
        >
          front ({len(plot.frontSetbackM)})
        </text>
      </svg>
      <figcaption className="text-[11px] text-muted-foreground">
        {buildable
          ? `Buildable ${
              getStoredUnitSystem() === "imperial"
                ? `${len(buildable.w)} × ${len(buildable.h)}`
                : `${buildable.w.toFixed(2)} × ${buildable.h.toFixed(2)} m`
            } inside the setbacks.`
          : "The setbacks leave no buildable area."}
        {breaching
          ? " The building does not fit."
          : building
            ? " The building fits."
            : ""}
      </figcaption>
    </figure>
  );
}
