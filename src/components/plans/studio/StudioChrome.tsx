/**
 * The drafting-application chrome around Plan Studio: the studio brand mark,
 * the tool palette groups and tiles, the inspector collapsible sections and
 * the calibrated board rulers. Presentation only; every action stays in PlanStudio.
 */
import { memo, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { rulerTicks } from "@/lib/plans/studio-layout";
import {
  computeRulerTicks,
  rulerSpanForViewport,
  type BoardViewportStore,
  type RulerUnit,
} from "@/lib/plans/board-grid-ruler";

/** Crisp geometric architectural mark for the Plan Studio title bar. */
export function StudioBrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      data-studio-brand
      className="flex shrink-0 items-center gap-2 pr-1 text-foreground"
    >
      <span
        aria-hidden
        className="grid h-7 w-7 place-items-center rounded-md border border-primary/25 bg-primary text-primary-foreground shadow-sm"
      >
        <svg
          viewBox="0 0 20 20"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="square"
        >
          <path d="M3 3h14v14H3z" strokeOpacity="0.95" />
          <path d="M3 10.5h7.5V17" strokeOpacity="0.95" />
          <path d="M10.5 3v4.5h6.5" strokeOpacity="0.7" />
        </svg>
      </span>
      <span
        className={
          compact
            ? "sr-only"
            : "hidden text-[13px] font-semibold tracking-tight text-foreground sm:inline"
        }
      >
        Plan Studio
      </span>
    </span>
  );
}

/** A named group in the tool palette ("Drafting tools", "Outdoor spaces"...). */
export function ToolGroup({
  title,
  showTitle = true,
  children,
}: {
  title: string;
  showTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className="space-y-1.5 lg:border-b lg:border-border/65 lg:pb-3.5 lg:last:border-b-0 lg:last:pb-0"
    >
      <p
        className={
          showTitle
            ? "px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
            : "sr-only"
        }
      >
        {title}
      </p>
      {children}
    </div>
  );
}

/**
 * A palette tile name. Beside the icon where the rail is wide; where it is
 * narrow (a phone, the stacked workspace) a short caption under the icon.
 */
export function ToolLabel({
  children,
  show,
  caption,
}: {
  children: ReactNode;
  show: boolean;
  caption?: ReactNode;
}) {
  if (show) return <span className="truncate">{children}</span>;
  return (
    <>
      <span
        aria-hidden
        data-tool-caption
        className="line-clamp-2 w-full text-center text-[10px] font-medium leading-tight text-current opacity-90"
      >
        {caption ?? children}
      </span>
      <span className="sr-only">{children}</span>
    </>
  );
}

/**
 * A collapsible inspector group styled as a precision architectural panel.
 * Closed content is hidden, not unmounted, so editing state survives collapse.
 */
export function InspectorGroup({
  id,
  title,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const bodyId = `inspector-${id}`;
  return (
    <div
      data-inspector-group={id}
      className="border-b border-border/80 bg-transparent last:border-b-0"
    >
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex min-h-10 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.09em] text-foreground/90 transition-colors duration-150 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className={`h-1.5 w-1.5 rounded-full transition-colors ${open ? "bg-primary" : "bg-border"}`}
            />
            {title}
          </span>
          <ChevronDown
            aria-hidden
            className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 ${open ? "" : "-rotate-90"}`}
          />
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="space-y-3 px-3.5 pb-4 pt-1">
        {children}
      </div>
    </div>
  );
}

export interface BoardRulerViewport {
  /** World coordinate (metres) at the start edge (left or top) of the SVG canvas. */
  visibleStartM: number;
  /** World coordinate (metres) at the end edge (right or bottom) of the SVG canvas. */
  visibleEndM: number;
  /** Exact SVG canvas span in CSS pixels along this ruler's axis. */
  pxSpan: number;
  /** Active display unit for ruler numbers. */
  unit: RulerUnit;
  /** Optional offset in CSS px from the outer container edge to the SVG canvas edge. */
  offsetPx?: number;
}

const RULER_THICKNESS_PX = 22;

/** Calibrated drafting ruler along the top or left edge of the board. */
export const BoardRuler = memo(function BoardRuler({
  orientation,
  length = 1200,
  viewport,
}: {
  orientation: "horizontal" | "vertical";
  length?: number;
  viewport?: BoardRulerViewport | null;
}) {
  const horizontal = orientation === "horizontal";

  if (
    viewport &&
    viewport.pxSpan > 0 &&
    viewport.visibleEndM > viewport.visibleStartM
  ) {
    const tickSet = computeRulerTicks(
      viewport.visibleStartM,
      viewport.visibleEndM,
      viewport.pxSpan,
      viewport.unit,
    );
    const span = viewport.pxSpan;
    const offsetPx = Math.max(0, viewport.offsetPx ?? 0);

    return (
      <svg
        aria-hidden
        data-board-ruler={orientation}
        data-ruler-unit={viewport.unit}
        data-ruler-major-step={tickSet.majorStepM}
        data-ruler-minor-step={tickSet.minorStepM}
        className="pointer-events-none block text-slate-600 dark:text-slate-300"
        style={
          horizontal
            ? {
                width: `${span}px`,
                height: `${RULER_THICKNESS_PX}px`,
                marginLeft: offsetPx ? `${offsetPx}px` : undefined,
              }
            : {
                width: `${RULER_THICKNESS_PX}px`,
                height: `${span}px`,
                marginTop: offsetPx ? `${offsetPx}px` : undefined,
              }
        }
        viewBox={
          horizontal
            ? `0 0 ${span} ${RULER_THICKNESS_PX}`
            : `0 0 ${RULER_THICKNESS_PX} ${span}`
        }
      >
        {tickSet.ticks.map((tick) => {
          const showLabel =
            tick.major &&
            tick.label !== undefined &&
            tick.px >= 2 &&
            tick.px <= span - 6;
          if (horizontal) {
            return (
              <g
                key={tick.worldM}
                data-ruler-tick={tick.major ? "major" : "minor"}
                data-world-m={tick.worldM}
              >
                <line
                  x1={tick.px}
                  x2={tick.px}
                  y1={tick.major ? 4 : RULER_THICKNESS_PX - 7}
                  y2={RULER_THICKNESS_PX}
                  stroke="currentColor"
                  strokeWidth={tick.major ? 1 : 0.7}
                  opacity={tick.major ? 0.85 : 0.42}
                />
                {showLabel && (
                  <text
                    x={tick.px + 2.5}
                    y={10.5}
                    fontSize={8.5}
                    fontWeight={600}
                    fill="currentColor"
                    opacity={0.92}
                    className="tabular-nums"
                  >
                    {tick.label}
                  </text>
                )}
              </g>
            );
          }
          return (
            <g
              key={tick.worldM}
              data-ruler-tick={tick.major ? "major" : "minor"}
              data-world-m={tick.worldM}
            >
              <line
                y1={tick.px}
                y2={tick.px}
                x1={tick.major ? 4 : RULER_THICKNESS_PX - 7}
                x2={RULER_THICKNESS_PX}
                stroke="currentColor"
                strokeWidth={tick.major ? 1 : 0.7}
                opacity={tick.major ? 0.85 : 0.42}
              />
              {showLabel && (
                <text
                  x={10.5}
                  y={tick.px + 3}
                  fontSize={8.5}
                  fontWeight={600}
                  fill="currentColor"
                  opacity={0.92}
                  textAnchor="end"
                  transform={`rotate(-90 10.5 ${tick.px + 3})`}
                  className="tabular-nums"
                >
                  {tick.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  const ticks = rulerTicks(length, 10);
  return (
    <svg
      aria-hidden
      data-board-ruler={orientation}
      className={
        horizontal
          ? "pointer-events-none block h-[22px] w-full text-slate-400"
          : "pointer-events-none block h-full w-[22px] text-slate-400"
      }
      preserveAspectRatio="none"
      viewBox={
        horizontal
          ? `0 0 ${length} ${RULER_THICKNESS_PX}`
          : `0 0 ${RULER_THICKNESS_PX} ${length}`
      }
    >
      {ticks.map((tick) =>
        horizontal ? (
          <line
            key={tick.at}
            x1={tick.at}
            x2={tick.at}
            y1={tick.major ? 4 : tick.at % 50 === 0 ? 10 : 15}
            y2={RULER_THICKNESS_PX}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.72 : 0.36}
          />
        ) : (
          <line
            key={tick.at}
            y1={tick.at}
            y2={tick.at}
            x1={tick.major ? 4 : tick.at % 50 === 0 ? 10 : 15}
            x2={RULER_THICKNESS_PX}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.72 : 0.36}
          />
        ),
      )}
    </svg>
  );
});

/**
 * A board ruler that follows the board's viewport store by itself, so a pan,
 * zoom or re-fit redraws the ruler without redrawing the studio around it.
 */
export function StudioBoardRuler({
  store,
  orientation,
  unit,
  edgePx,
}: {
  store: BoardViewportStore;
  orientation: "horizontal" | "vertical";
  unit: RulerUnit;
  edgePx: number;
}) {
  const info = useSyncExternalStore(store.subscribe, store.get, store.get);
  const span = rulerSpanForViewport(info, orientation, unit, edgePx);
  return <BoardRuler orientation={orientation} length={1200} viewport={span} />;
}
