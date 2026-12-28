/**
 * Realistic, movable 2D architectural elevations for Plan Studio.
 *
 * Displays all four cardinal facades (front/south, rear/north, right/east,
 * left/west) projected directly from the drawn rooms, openings, wall heights
 * and roof model (lib/plans/roof-model.ts). Users can view all four elevations
 * together or focus on any single facade, drag to pan, zoom smoothly with the
 * mouse wheel, pinch or toolbar buttons, navigate with keyboard shortcuts, and
 * export the current sheet as a crisp vector SVG file.
 */

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Download, Minus, Move, Plus, RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { PresetDocument } from "@/lib/plans/preset-document";
import type { RoofModel } from "@/lib/plans/roof-model";
import {
  buildElevation,
  ELEVATION_SIDES,
  type ElevationProjection,
  type FullElevationSide,
  type ProjectedBayProfile,
  type ProjectedOpening,
} from "@/lib/plans/elevation-scene";

interface PlanElevations2DProps {
  document: PresetDocument;
  roof: RoofModel;
}

type ViewSelection = "all" | FullElevationSide;

const ZOOM_MIN = 0.6;
const ZOOM_MAX = 4.5;
const ZOOM_STEP = 0.25;

const fmt = (value: number) => `${value.toFixed(2)} m`;

function clampZoom(value: number) {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number(value.toFixed(2))));
}

function OpeningGraphic({
  opening,
  X,
  Y,
  uid,
}: {
  opening: ProjectedOpening;
  X: (v: number) => number;
  Y: (v: number) => number;
  uid: string;
}) {
  const x = X(opening.x);
  const w = Math.max(0.18, opening.width);
  const h = Math.max(0.25, opening.height);
  const y = Y(opening.y + h);
  const frame = 0.055;
  const isWindow = opening.category === "window";
  const isEntrance = opening.category === "entrance_door";
  const isArch = opening.style === "archway";

  if (isWindow) {
    const innerX = x + frame;
    const innerY = y + frame;
    const innerW = Math.max(0.06, w - frame * 2);
    const innerH = Math.max(0.06, h - frame * 2);
    const panes = Math.max(1, opening.panes);
    const isFrameless =
      opening.style === "frameless" || opening.style === "frameless_tall";
    const isLouvre = opening.style === "louvre";
    const sillH = 0.085;

    return (
      <g data-testid={`elevation-opening-${opening.id}`} data-opening-kind="window">
        {/* Soft lintel reveal shadow */}
        <rect
          x={x - 0.03}
          y={y + 0.03}
          width={w + 0.06}
          height={h + 0.03}
          fill="rgba(30,41,59,0.22)"
        />
        {/* Outer frame */}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={isFrameless ? "#475569" : "#2f353d"}
          stroke="#1e293b"
          strokeWidth={isFrameless ? 0.025 : 0.035}
        />
        {/* Reflective glass pane */}
        <rect
          x={isFrameless ? x + 0.02 : innerX}
          y={isFrameless ? y + 0.02 : innerY}
          width={isFrameless ? Math.max(0.06, w - 0.04) : innerW}
          height={isFrameless ? Math.max(0.06, h - 0.04) : innerH}
          fill={`url(#${uid}-glass)`}
        />
        {/* Diagonal sky highlight */}
        <polygon
          points={`${(innerX + innerW * 0.08).toFixed(3)},${(innerY + innerH).toFixed(3)} ${(innerX + innerW * 0.36).toFixed(3)},${innerY.toFixed(3)} ${(innerX + innerW * 0.56).toFixed(3)},${innerY.toFixed(3)} ${(innerX + innerW * 0.28).toFixed(3)},${(innerY + innerH).toFixed(3)}`}
          fill="rgba(255,255,255,0.34)"
        />
        {/* Mullions / louvre blades */}
        {isLouvre
          ? Array.from({ length: Math.max(3, Math.floor(innerH / 0.14)) }).map(
              (_, i, arr) => {
                const by = innerY + ((i + 0.5) / arr.length) * innerH;
                return (
                  <line
                    key={i}
                    x1={innerX}
                    x2={innerX + innerW}
                    y1={by}
                    y2={by}
                    stroke="#334155"
                    strokeWidth={0.024}
                    opacity={0.78}
                  />
                );
              },
            )
          : panes > 1 &&
            Array.from({ length: panes - 1 }).map((_, i) => {
              const mx = innerX + ((i + 1) / panes) * innerW;
              return (
                <line
                  key={i}
                  x1={mx}
                  x2={mx}
                  y1={innerY}
                  y2={innerY + innerH}
                  stroke="#2f353d"
                  strokeWidth={isFrameless ? 0.025 : 0.045}
                />
              );
            })}
        {/* Transom bar on tall windows */}
        {h >= 1.5 && !isLouvre && (
          <line
            x1={innerX}
            x2={innerX + innerW}
            y1={innerY + innerH * 0.32}
            y2={innerY + innerH * 0.32}
            stroke="#2f353d"
            strokeWidth={0.036}
          />
        )}
        {/* Precast concrete window sill + drip shadow */}
        {opening.y > 0.15 && (
          <>
            <rect
              x={x - 0.07}
              y={y + h}
              width={w + 0.14}
              height={sillH}
              fill="#d6d1c8"
              stroke="#475569"
              strokeWidth={0.024}
            />
            <rect
              x={x - 0.05}
              y={y + h + sillH}
              width={w + 0.1}
              height={0.045}
              fill="rgba(30,41,59,0.22)"
            />
          </>
        )}
      </g>
    );
  }

  // Doors (entrance_door / internal_door) and archways.
  const leafCount =
    opening.style === "double"
      ? 2
      : opening.style === "bifold"
        ? Math.max(2, Math.min(4, opening.panes))
        : 1;
  const innerX = x + frame;
  const innerY = y + frame;
  const innerW = Math.max(0.08, w - frame * 2);
  const innerH = Math.max(0.15, h - frame);

  if (isArch) {
    const r = Math.min(innerW / 2, innerH * 0.45);
    const d = `M ${innerX} ${innerY + innerH} L ${innerX} ${innerY + r} A ${r} ${r} 0 0 1 ${innerX + innerW} ${innerY + r} L ${innerX + innerW} ${innerY + innerH} Z`;
    return (
      <g data-testid={`elevation-opening-${opening.id}`} data-opening-kind="archway">
        <path d={d} fill="#334155" opacity={0.28} stroke="#475569" strokeWidth={0.04} />
      </g>
    );
  }

  return (
    <g data-testid={`elevation-opening-${opening.id}`} data-opening-kind="door">
      {/* Frame shadow */}
      <rect
        x={x - 0.03}
        y={y + 0.02}
        width={w + 0.06}
        height={h}
        fill="rgba(30,41,59,0.24)"
      />
      {/* Door frame */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#3b3632"
        stroke="#1e293b"
        strokeWidth={0.032}
      />
      {/* Walnut veneer door leaves */}
      <rect
        x={innerX}
        y={innerY}
        width={innerW}
        height={innerH}
        fill={`url(#${uid}-wood)`}
      />
      {/* Leaf panel details */}
      {Array.from({ length: leafCount }).map((_, i) => {
        const lw = innerW / leafCount;
        const lx = innerX + i * lw;
        const padX = Math.min(0.1, lw * 0.16);
        const padY = 0.14;
        const upperH = innerH * 0.4;
        const lowerH = innerH * 0.34;
        return (
          <g key={i}>
            {i > 0 && (
              <line
                x1={lx}
                x2={lx}
                y1={innerY}
                y2={innerY + innerH}
                stroke="#3a2314"
                strokeWidth={0.03}
              />
            )}
            {lw > 0.28 && (
              <>
                <rect
                  x={lx + padX}
                  y={innerY + padY}
                  width={Math.max(0.08, lw - padX * 2)}
                  height={upperH}
                  fill={isEntrance ? `url(#${uid}-glass)` : "rgba(42,24,12,0.16)"}
                  stroke="#4a2e1a"
                  strokeWidth={0.024}
                />
                <rect
                  x={lx + padX}
                  y={innerY + padY + upperH + 0.12}
                  width={Math.max(0.08, lw - padX * 2)}
                  height={lowerH}
                  fill="rgba(42,24,12,0.22)"
                  stroke="#4a2e1a"
                  strokeWidth={0.024}
                />
              </>
            )}
            {/* Stainless lever handle */}
            <circle
              cx={
                leafCount === 2 && i === 0
                  ? lx + lw - 0.11
                  : leafCount === 1
                    ? lx + lw - 0.13
                    : lx + 0.11
              }
              cy={innerY + innerH * 0.52}
              r={0.038}
              fill="#e2e8f0"
              stroke="#334155"
              strokeWidth={0.015}
            />
          </g>
        );
      })}
      {/* Entrance threshold step */}
      {isEntrance && (
        <rect
          x={x - 0.12}
          y={Y(opening.y)}
          width={w + 0.24}
          height={0.12}
          fill="#c8c2b7"
          stroke="#475569"
          strokeWidth={0.025}
        />
      )}
    </g>
  );
}

/** Bay and bow roofs over the glass, metres tall on the elevation. */
const BAY_ROOF_H = 0.22;

/**
 * A bay or bow window seen face on: each facet's low wall and glass, the
 * cheeks shaded as they turn away, one sill across, and the small roof over
 * the head (hipped over a bay, curved over a bow).
 */
function BayGraphic({
  opening,
  X,
  Y,
  uid,
}: {
  opening: ProjectedOpening;
  X: (v: number) => number;
  Y: (v: number) => number;
  uid: string;
}) {
  const bay = opening.bay!;
  const head = opening.y + opening.height;
  const sill = opening.y;
  const left = X(opening.x);
  const right = X(opening.x + opening.width);
  const front =
    bay.facets.reduce(
      (best, facet) => (facet.facing > best.facing ? facet : best),
      bay.facets[0] ?? { x: opening.x, width: opening.width, facing: 1 },
    );
  const roof =
    bay.shape === "bow"
      ? `M ${(left - 0.05).toFixed(3)} ${Y(head).toFixed(3)} Q ${((left + right) / 2).toFixed(3)} ${Y(head + BAY_ROOF_H * 2).toFixed(3)} ${(right + 0.05).toFixed(3)} ${Y(head).toFixed(3)} Z`
      : `M ${(left - 0.05).toFixed(3)} ${Y(head).toFixed(3)} L ${(right + 0.05).toFixed(3)} ${Y(head).toFixed(3)} L ${X(front.x + front.width).toFixed(3)} ${Y(head + BAY_ROOF_H).toFixed(3)} L ${X(front.x).toFixed(3)} ${Y(head + BAY_ROOF_H).toFixed(3)} Z`;
  return (
    <g
      data-testid={`elevation-opening-${opening.id}`}
      data-opening-kind="window"
      data-bay-shape={bay.shape}
      data-bay-facets={bay.facets.length}
      data-bay-projection={bay.projectionM.toFixed(3)}
    >
      {/* Shadow the bay throws on the wall behind it */}
      <rect
        x={left - 0.07}
        y={Y(head + BAY_ROOF_H)}
        width={opening.width + 0.14}
        height={head + BAY_ROOF_H - bay.baseY}
        fill="rgba(30,41,59,0.16)"
      />
      {bay.facets.map((facet, index) => {
        const turnedAway = Math.max(0, 1 - facet.facing);
        return (
          <g key={index} data-bay-part="facet" data-facing={facet.facing}>
            {sill - bay.baseY > 0.01 && (
              <>
                <rect
                  data-bay-part="riser"
                  x={X(facet.x)}
                  y={Y(sill)}
                  width={facet.width}
                  height={sill - bay.baseY}
                  fill={`url(#${uid}-wall)`}
                  stroke="#334155"
                  strokeWidth={0.025}
                />
                {turnedAway > 0.02 && (
                  <rect
                    x={X(facet.x)}
                    y={Y(sill)}
                    width={facet.width}
                    height={sill - bay.baseY}
                    fill={`rgba(15,23,42,${(turnedAway * 0.7).toFixed(3)})`}
                  />
                )}
              </>
            )}
            <rect
              data-bay-part="glass"
              x={X(facet.x)}
              y={Y(head)}
              width={facet.width}
              height={opening.height}
              fill="#2f353d"
              stroke="#1e293b"
              strokeWidth={0.03}
            />
            <rect
              x={X(facet.x) + 0.04}
              y={Y(head) + 0.04}
              width={Math.max(0.02, facet.width - 0.08)}
              height={Math.max(0.02, opening.height - 0.08)}
              fill={`url(#${uid}-glass)`}
              opacity={0.5 + 0.5 * facet.facing}
            />
          </g>
        );
      })}
      <rect
        x={left - 0.05}
        y={Y(sill)}
        width={opening.width + 0.1}
        height={0.06}
        fill="#e2e8f0"
        stroke="#475569"
        strokeWidth={0.02}
      />
      <path
        data-bay-part="roof"
        d={roof}
        fill="#64748b"
        stroke="#1f2937"
        strokeWidth={0.03}
        strokeLinejoin="round"
      />
    </g>
  );
}

/** A bay seen end on past the facade: low wall, glass and roof as one block. */
function BayProfileGraphic({
  profile,
  X,
  Y,
  uid,
}: {
  profile: ProjectedBayProfile;
  X: (v: number) => number;
  Y: (v: number) => number;
  uid: string;
}) {
  const x = X(profile.x);
  const w = profile.width;
  return (
    <g
      data-testid={`elevation-bay-profile-${profile.id}`}
      data-bay-shape={profile.shape}
    >
      {profile.sillY - profile.baseY > 0.01 && (
        <rect
          x={x}
          y={Y(profile.sillY)}
          width={w}
          height={profile.sillY - profile.baseY}
          fill={`url(#${uid}-wall)`}
          stroke="#334155"
          strokeWidth={0.025}
        />
      )}
      <rect
        x={x}
        y={Y(profile.headY)}
        width={w}
        height={profile.headY - profile.sillY}
        fill="#2f353d"
        stroke="#1e293b"
        strokeWidth={0.03}
      />
      <rect
        x={x + 0.03}
        y={Y(profile.headY) + 0.04}
        width={Math.max(0.02, w - 0.06)}
        height={Math.max(0.02, profile.headY - profile.sillY - 0.08)}
        fill={`url(#${uid}-glass)`}
        opacity={0.6}
      />
      <rect
        x={x - 0.03}
        y={Y(profile.headY + BAY_ROOF_H)}
        width={w + 0.06}
        height={BAY_ROOF_H}
        fill="#64748b"
        stroke="#1f2937"
        strokeWidth={0.03}
      />
    </g>
  );
}

function ElevationSheet({
  projection,
  roof,
  title,
  focused,
  svgRef,
}: {
  projection: ElevationProjection;
  roof: RoofModel;
  title: string;
  focused: boolean;
  svgRef?: (el: SVGSVGElement | null) => void;
}) {
  const { t } = useLanguage();
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  const { start, length, wallTopM, highestM, levels, roofOutline, side } =
    projection;
  const bayProfiles = projection.bayProfiles ?? [];
  const xs = [
    start,
    start + length,
    ...roofOutline.map((p) => p[0]),
    ...bayProfiles.flatMap((p) => [p.x, p.x + p.width]),
  ];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const padX = Math.max(1.5, length * 0.16);
  const padTop = 1.25;
  const padBottom = 1.25;
  const vbW = maxX - minX + padX * 2;
  const vbH = highestM + padTop + padBottom;
  const Y = (y: number) => vbH - padBottom - y;
  const X = (x: number) => x - minX + padX;
  const isFlat = roof.style === "flat";
  const hasRoof = roofOutline.length > 2;
  const groundY = Y(0);
  const plinthH = 0.26;
  const scaleLen = length >= 8 ? 2 : 1;

  return (
    <figure
      className={`min-w-0 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm ${
        focused ? "w-full" : ""
      }`}
    >
      <figcaption className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
        <span className="font-semibold text-slate-800">{title}</span>
        <span className="inline-flex items-center gap-1.5 tabular-nums text-[11px] text-slate-500">
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-semibold text-slate-700">
            {projection.compass}
          </span>
          <span>
            {fmt(length)} × {fmt(highestM)}
          </span>
        </span>
      </figcaption>
      <svg
        ref={svgRef}
        data-testid={`elevation-${side}-svg`}
        role="img"
        aria-label={`${title}: ${t("wall height")} ${fmt(wallTopM)}, ${t("overall height")} ${fmt(highestM)}`}
        viewBox={`0 0 ${vbW.toFixed(3)} ${vbH.toFixed(3)}`}
        className={`block w-full select-none ${focused ? "h-[360px] sm:h-[440px]" : "h-auto"}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Daylight sky gradient */}
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9cc3e8" />
            <stop offset="58%" stopColor="#dcebf7" />
            <stop offset="100%" stopColor="#f8f5ef" />
          </linearGradient>
          {/* Warm architectural stucco wall */}
          <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#faf7f1" />
            <stop offset="68%" stopColor="#f0ebe1" />
            <stop offset="100%" stopColor="#e5dfd3" />
          </linearGradient>
          {/* Slightly recessed facade tint */}
          <linearGradient id={`${uid}-wall-back`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ded9cf" />
            <stop offset="100%" stopColor="#d1cbc0" />
          </linearGradient>
          {/* Terracotta roof tile courses */}
          <pattern
            id={`${uid}-tiles`}
            width="0.38"
            height="0.26"
            patternUnits="userSpaceOnUse"
          >
            <rect width="0.38" height="0.26" fill="#9a4a33" />
            <line x1="0" y1="0.26" x2="0.38" y2="0.26" stroke="#5c2415" strokeWidth="0.032" />
            <line x1="0.19" y1="0" x2="0.19" y2="0.13" stroke="#783420" strokeWidth="0.022" />
            <line x1="0" y1="0.13" x2="0" y2="0.26" stroke="#783420" strokeWidth="0.022" />
            <rect x="0.02" y="0.02" width="0.14" height="0.08" fill="#b86043" opacity="0.35" />
            <rect x="0.21" y="0.15" width="0.14" height="0.08" fill="#b86043" opacity="0.35" />
          </pattern>
          {/* Reflective architectural glazing */}
          <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7fb4da" />
            <stop offset="48%" stopColor="#c9e2f5" />
            <stop offset="100%" stopColor="#6c9ec4" />
          </linearGradient>
          {/* Walnut door grain */}
          <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#6c452b" />
            <stop offset="35%" stopColor="#86593a" />
            <stop offset="70%" stopColor="#73492e" />
            <stop offset="100%" stopColor="#5e3a23" />
          </linearGradient>
          {/* Earth ground hatch */}
          <pattern
            id={`${uid}-earth`}
            width="0.45"
            height="0.45"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="0.45" height="0.45" fill="#dfe4d9" />
            <line x1="0" y1="0" x2="0" y2="0.45" stroke="#b6bfa9" strokeWidth="0.04" />
          </pattern>
          {/* Soft ground foliage gradient */}
          <radialGradient id={`${uid}-sun`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,244,214,0.85)" />
            <stop offset="100%" stopColor="rgba(255,244,214,0)" />
          </radialGradient>
        </defs>

        {/* Sky backdrop */}
        <rect x={0} y={0} width={vbW} height={groundY} fill={`url(#${uid}-sky)`} />
        <circle
          cx={vbW * 0.82}
          cy={padTop * 0.62}
          r={Math.min(1.1, vbW * 0.12)}
          fill={`url(#${uid}-sun)`}
        />

        {/* Ground plane & soil hatch */}
        <rect
          x={0}
          y={groundY}
          width={vbW}
          height={padBottom}
          fill={`url(#${uid}-earth)`}
        />
        {/* Subtle flanking architectural shrub silhouettes for scale */}
        <g opacity={0.72}>
          <ellipse
            cx={Math.max(0.55, X(start) - 0.8)}
            cy={groundY - 0.36}
            rx={0.44}
            ry={0.38}
            fill="#8ba678"
            stroke="#5f7850"
            strokeWidth={0.025}
          />
          <ellipse
            cx={Math.min(vbW - 0.55, X(start + length) + 0.8)}
            cy={groundY - 0.42}
            rx={0.5}
            ry={0.44}
            fill="#7d9b6b"
            stroke="#556e47"
            strokeWidth={0.025}
          />
        </g>

        {/* Main elevation envelope */}
        <rect
          data-testid={`elevation-${side}-walls`}
          x={X(start)}
          y={Y(wallTopM)}
          width={length}
          height={wallTopM}
          fill={`url(#${uid}-wall)`}
          stroke="#334155"
          strokeWidth={0.05}
        />

        {/* Recessed / stepped room facade depth shading */}
        {projection.wallBands.map((band) => {
          if (band.depthOffset <= 0.15) return null;
          return (
            <rect
              key={`${band.roomId}-${band.floor}`}
              x={X(band.x)}
              y={Y(band.y + band.height)}
              width={band.width}
              height={band.height}
              fill={`url(#${uid}-wall-back)`}
              stroke="#64748b"
              strokeWidth={0.025}
              opacity={0.72}
            />
          );
        })}

        {/* Foundation plinth band */}
        <rect
          x={X(start) - 0.08}
          y={groundY}
          width={length + 0.16}
          height={plinthH}
          fill="#9d968c"
          stroke="#334155"
          strokeWidth={0.04}
        />

        {/* Floor level datum lines across facade */}
        {levels.slice(1).map((base) => (
          <g key={base}>
            <line
              x1={X(start)}
              x2={X(start + length)}
              y1={Y(base)}
              y2={Y(base)}
              stroke="#64748b"
              strokeWidth={0.032}
              strokeDasharray="0.18 0.11"
            />
            <text
              x={X(start + length) + 0.16}
              y={Y(base) + 0.07}
              fontSize={0.21}
              fill="#475569"
            >
              FFL +{base.toFixed(2)}
            </text>
          </g>
        ))}

        {/* Soft cast shadow beneath eaves / roof overhang */}
        {hasRoof && !isFlat && (
          <rect
            x={X(start)}
            y={Y(wallTopM)}
            width={length}
            height={0.32}
            fill="rgba(30,41,59,0.22)"
          />
        )}

        {/* Projected real doors and windows */}
        {bayProfiles.map((profile) => (
          <BayProfileGraphic
            key={`profile-${profile.id}`}
            profile={profile}
            X={X}
            Y={Y}
            uid={uid}
          />
        ))}
        {projection.openings.map((opening) =>
          opening.bay ? (
            <BayGraphic
              key={opening.id}
              opening={opening}
              X={X}
              Y={Y}
              uid={uid}
            />
          ) : (
            <OpeningGraphic
              key={opening.id}
              opening={opening}
              X={X}
              Y={Y}
              uid={uid}
            />
          ),
        )}

        {/* Roof silhouette (kept as exact polygon for gable triangle check) */}
        {hasRoof && (
          <polygon
            data-testid={`elevation-${side}-roof`}
            points={roofOutline
              .map(([rx, ry]) => `${X(rx).toFixed(3)},${Y(ry).toFixed(3)}`)
              .join(" ")}
            fill={isFlat ? "#cbd5e1" : `url(#${uid}-tiles)`}
            stroke="#1f2937"
            strokeWidth={0.055}
            strokeLinejoin="round"
          />
        )}

        {/* Flat roof coping flashing trim */}
        {hasRoof && isFlat && (
          <rect
            x={X(start) - 0.06}
            y={Y(roof.topM) - 0.04}
            width={length + 0.12}
            height={0.11}
            fill="#64748b"
            stroke="#1e293b"
            strokeWidth={0.028}
          />
        )}

        {/* Ground datum line */}
        <line
          x1={0}
          x2={vbW}
          y1={groundY}
          y2={groundY}
          stroke="#334155"
          strokeWidth={0.07}
        />

        {/* Vertical overall height dimension string */}
        <g stroke="#475569" strokeWidth={0.026}>
          <line x1={0.62} x2={0.62} y1={groundY} y2={Y(highestM)} />
          <line x1={0.5} x2={0.74} y1={groundY} y2={groundY} />
          <line x1={0.5} x2={0.74} y1={Y(highestM)} y2={Y(highestM)} />
          <line
            x1={0.74}
            x2={X(start)}
            y1={Y(highestM)}
            y2={Y(highestM)}
            strokeDasharray="0.12 0.1"
            opacity={0.55}
          />
        </g>
        <text
          x={0.5}
          y={(groundY + Y(highestM)) / 2}
          fontSize={0.27}
          fill="#1e293b"
          textAnchor="middle"
          transform={`rotate(-90 0.5 ${(groundY + Y(highestM)) / 2})`}
        >
          {fmt(highestM)}
        </text>
        <text x={0.18} y={Y(highestM) - 0.16} fontSize={0.22} fill="#475569">
          {fmt(highestM)}
        </text>

        {/* Horizontal width dimension string with architectural ticks */}
        <g stroke="#475569" strokeWidth={0.026}>
          <line
            x1={X(start)}
            x2={X(start + length)}
            y1={groundY + 0.62}
            y2={groundY + 0.62}
          />
          <line
            x1={X(start)}
            x2={X(start)}
            y1={groundY + 0.34}
            y2={groundY + 0.74}
          />
          <line
            x1={X(start + length)}
            x2={X(start + length)}
            y1={groundY + 0.34}
            y2={groundY + 0.74}
          />
        </g>
        <text
          x={X(start + length / 2)}
          y={groundY + 0.94}
          fontSize={0.32}
          fontWeight={600}
          textAnchor="middle"
          fill="#1e293b"
        >
          {fmt(length)}
        </text>

        {/* Graphic scale bar */}
        <g transform={`translate(${(vbW - scaleLen - 0.25).toFixed(3)}, ${(groundY + 0.78).toFixed(3)})`}>
          <rect x={0} y={0} width={scaleLen / 2} height={0.09} fill="#1e293b" />
          <rect
            x={scaleLen / 2}
            y={0}
            width={scaleLen / 2}
            height={0.09}
            fill="#ffffff"
            stroke="#1e293b"
            strokeWidth={0.02}
          />
          <text x={0} y={0.27} fontSize={0.18} fill="#475569">
            0
          </text>
          <text
            x={scaleLen}
            y={0.27}
            fontSize={0.18}
            textAnchor="end"
            fill="#475569"
          >
            {scaleLen} m
          </text>
        </g>

        {/* GL datum label */}
        <text x={0.18} y={groundY - 0.1} fontSize={0.19} fill="#475569">
          GL 0.00
        </text>
      </svg>
    </figure>
  );
}

const controlBtnClass =
  "inline-flex items-center justify-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-45";

const tabClass = (on: boolean) =>
  `rounded-md px-2 py-1 text-xs font-medium transition-colors ${
    on
      ? "bg-background text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground"
  }`;

export default function PlanElevations2D({
  document,
  roof,
}: PlanElevations2DProps) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<ViewSelection>("all");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const svgRefs = useRef<Partial<Record<FullElevationSide, SVGSVGElement | null>>>({});

  const projections = useMemo(() => {
    const out: ElevationProjection[] = [];
    for (const meta of ELEVATION_SIDES) {
      const built = buildElevation(document, roof, meta.key);
      if (built) out.push(built);
    }
    return out;
  }, [document, roof]);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey && zoom === 1 && Math.abs(event.deltaY) < 40) {
      return;
    }
    event.preventDefault();
    const step = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
    setZoom((current) => clampZoom(current + step));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragOrigin.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events in jsdom may not support pointer capture.
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    setPan({
      x: Math.round(origin.panX + (event.clientX - origin.startX)),
      y: Math.round(origin.panY + (event.clientY - origin.startY)),
    });
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    dragOrigin.current = null;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release errors when pointer capture was never acquired.
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const nudge = 24;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      setZoom((z) => clampZoom(z + ZOOM_STEP));
    } else if (event.key === "-") {
      event.preventDefault();
      setZoom((z) => clampZoom(z - ZOOM_STEP));
    } else if (event.key === "0") {
      event.preventDefault();
      resetView();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setPan((p) => ({ ...p, x: p.x + nudge }));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setPan((p) => ({ ...p, x: p.x - nudge }));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setPan((p) => ({ ...p, y: p.y + nudge }));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setPan((p) => ({ ...p, y: p.y - nudge }));
    }
  };

  const exportSvg = () => {
    const targetSide: FullElevationSide = selected === "all" ? "front" : selected;
    const svgEl = svgRefs.current[targetSide];
    if (!svgEl || typeof window === "undefined") return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    const safeName = (document.name || "plan").trim().replace(/[^\w-]+/g, "-");
    link.href = url;
    link.download = `${safeName}-${targetSide}-elevation.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!roof.footprint || projections.length === 0) {
    return (
      <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        {t("Add a room to see it in 3D.")}
      </p>
    );
  }

  const visible =
    selected === "all"
      ? projections
      : projections.filter((p) => p.side === selected);

  return (
    <div className="space-y-2" data-testid="plan-elevations">
      {/* Interactive toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={t("Elevation view")}
          className="inline-flex flex-wrap rounded-lg bg-muted p-0.5"
        >
          <button
            type="button"
            aria-pressed={selected === "all"}
            onClick={() => {
              setSelected("all");
              resetView();
            }}
            className={tabClass(selected === "all")}
          >
            {t("All 4")}
          </button>
          {ELEVATION_SIDES.map((meta) => (
            <button
              key={meta.key}
              type="button"
              aria-pressed={selected === meta.key}
              onClick={() => {
                setSelected(meta.key);
                resetView();
              }}
              className={tabClass(selected === meta.key)}
            >
              {t(meta.shortLabel)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label={t("Zoom out elevations")}
            onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
            disabled={zoom <= ZOOM_MIN}
            className={controlBtnClass}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <span
            data-testid="elevation-zoom"
            className="min-w-[3.25rem] text-center text-xs font-medium tabular-nums text-foreground"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label={t("Zoom in elevations")}
            onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
            disabled={zoom >= ZOOM_MAX}
            className={controlBtnClass}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={resetView}
            className={controlBtnClass}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t("Reset 2D view")}
          </button>
          <button
            type="button"
            onClick={exportSvg}
            className={controlBtnClass}
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            {t("Export SVG")}
          </button>
        </div>
      </div>

      {/* Movable pan & zoom drafting viewport */}
      <div
        data-testid="elevation-viewport"
        tabIndex={0}
        role="region"
        aria-label={t("Movable 2D elevation viewport. Drag to pan, scroll or use plus and minus to zoom, press 0 to reset.")}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        onDoubleClick={resetView}
        className={`relative overflow-hidden rounded-xl border border-border bg-slate-100 p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-white/10 dark:bg-slate-200 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          data-testid="elevation-pan-layer"
          data-pan-x={pan.x}
          data-pan-y={pan.y}
          data-zoom={zoom}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          className={
            selected === "all"
              ? `grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${dragging ? "" : "transition-transform duration-75"}`
              : dragging
                ? ""
                : "transition-transform duration-75"
          }
        >
          {visible.map((projection) => {
            const meta = ELEVATION_SIDES.find((s) => s.key === projection.side)!;
            return (
              <ElevationSheet
                key={projection.side}
                projection={projection}
                roof={roof}
                title={t(meta.label)}
                focused={selected !== "all"}
                svgRef={(el) => {
                  svgRefs.current[projection.side] = el;
                }}
              />
            );
          })}
        </div>
        <p className="pointer-events-none mt-2 flex items-center justify-end gap-1 text-[11px] text-slate-600">
          <Move className="h-3 w-3" aria-hidden />
          {t("Drag to pan, scroll or use +/- to zoom, double-click to reset")}
        </p>
      </div>
    </div>
  );
}
