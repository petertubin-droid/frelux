/**
 * The drawn plan as two flat elevations, front and side, with its roof.
 *
 * Drawn from the same roof model as the 3D view (lib/plans/roof-model.ts), so
 * the two never disagree, and readable on any browser: it needs no WebGL.
 */

import { useLanguage } from "@/lib/i18n";
import type { PresetDocument } from "@/lib/plans/preset-document";
import {
  roofElevation,
  storeyLevels,
  type ElevationSide,
  type RoofModel,
} from "@/lib/plans/roof-model";

interface PlanElevations2DProps {
  document: PresetDocument;
  roof: RoofModel;
}

const fmt = (value: number) => `${value.toFixed(2)} m`;

function Elevation({
  document,
  roof,
  side,
  title,
}: PlanElevations2DProps & { side: ElevationSide; title: string }) {
  const { t } = useLanguage();
  const footprint = roof.footprint;
  if (!footprint) return null;
  const { bases, topM } = storeyLevels(document.rooms ?? []);
  const start = side === "front" ? footprint.x0 : 0;
  const length =
    side === "front"
      ? footprint.x1 - footprint.x0
      : footprint.z1 - footprint.z0;
  const outline = roofElevation(roof, side);
  const xs = [start, start + length, ...outline.map((p) => p[0])];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const highest = Math.max(topM, roof.topM);
  const pad = 1.2;
  const vbW = maxX - minX + pad * 2;
  const vbH = highest + pad * 2;
  // SVG y runs down; a level of y metres sits at vbH - pad - y.
  const Y = (y: number) => vbH - pad - y;
  const X = (x: number) => x - minX + pad;
  const levels = bases;

  return (
    <figure className="min-w-0 flex-1 rounded-lg border border-border bg-white p-2 dark:bg-slate-50">
      <figcaption className="mb-1 text-xs font-semibold text-slate-700">
        {title}
      </figcaption>
      <svg
        role="img"
        aria-label={`${title}: ${t("wall height")} ${fmt(topM)}, ${t("overall height")} ${fmt(highest)}`}
        viewBox={`0 0 ${vbW.toFixed(3)} ${vbH.toFixed(3)}`}
        className="h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <line
          x1={0}
          x2={vbW}
          y1={Y(0)}
          y2={Y(0)}
          stroke="#475569"
          strokeWidth={0.06}
        />
        <rect
          data-testid={`elevation-${side}-walls`}
          x={X(start)}
          y={Y(topM)}
          width={length}
          height={topM}
          fill="#f1efe9"
          stroke="#334155"
          strokeWidth={0.05}
        />
        {levels.slice(1).map((base) => (
          <line
            key={base}
            x1={X(start)}
            x2={X(start + length)}
            y1={Y(base)}
            y2={Y(base)}
            stroke="#94a3b8"
            strokeWidth={0.03}
            strokeDasharray="0.2 0.12"
          />
        ))}
        {outline.length > 2 && (
          <polygon
            data-testid={`elevation-${side}-roof`}
            points={outline
              .map(([x, y]) => `${X(x).toFixed(3)},${Y(y).toFixed(3)}`)
              .join(" ")}
            fill={roof.style === "flat" ? "#cbd5e1" : "#9a4a33"}
            stroke="#1f2937"
            strokeWidth={0.05}
            strokeLinejoin="round"
          />
        )}
        <text
          x={X(start + length / 2)}
          y={vbH - 0.3}
          fontSize={0.42}
          textAnchor="middle"
          fill="#334155"
        >
          {fmt(length)}
        </text>
        <text x={0.15} y={Y(highest) + 0.4} fontSize={0.38} fill="#334155">
          {fmt(highest)}
        </text>
      </svg>
    </figure>
  );
}

export default function PlanElevations2D({
  document,
  roof,
}: PlanElevations2DProps) {
  const { t } = useLanguage();
  if (!roof.footprint) {
    return (
      <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        {t("Add a room to see it in 3D.")}
      </p>
    );
  }
  return (
    <div
      className="flex flex-col gap-2 sm:flex-row"
      data-testid="plan-elevations"
    >
      <Elevation
        document={document}
        roof={roof}
        side="front"
        title={t("Front elevation (south)")}
      />
      <Elevation
        document={document}
        roof={roof}
        side="side"
        title={t("Side elevation (east)")}
      />
    </div>
  );
}
