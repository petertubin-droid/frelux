/**
 * The drafting-application chrome around Plan Studio: the studio brand mark,
 * the tool palette groups and tiles, the inspector collapsible sections and
 * the calibrated board rulers. Presentation only; every action stays in PlanStudio.
 */
import { memo, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { rulerTicks } from "@/lib/plans/studio-layout";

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

/** Calibrated drafting ruler along the top or left edge of the board. */
export const BoardRuler = memo(function BoardRuler({
  orientation,
  length,
}: {
  orientation: "horizontal" | "vertical";
  length: number;
}) {
  const ticks = rulerTicks(length, 10);
  const horizontal = orientation === "horizontal";
  return (
    <svg
      aria-hidden
      data-board-ruler={orientation}
      className={
        horizontal
          ? "pointer-events-none block h-4 w-full text-slate-400"
          : "pointer-events-none block h-full w-4 text-slate-400"
      }
      preserveAspectRatio="none"
      viewBox={horizontal ? `0 0 ${length} 16` : `0 0 16 ${length}`}
    >
      {ticks.map((tick) =>
        horizontal ? (
          <line
            key={tick.at}
            x1={tick.at}
            x2={tick.at}
            y1={tick.major ? 3 : tick.at % 50 === 0 ? 7 : 11}
            y2={16}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.72 : 0.36}
          />
        ) : (
          <line
            key={tick.at}
            y1={tick.at}
            y2={tick.at}
            x1={tick.major ? 3 : tick.at % 50 === 0 ? 7 : 11}
            x2={16}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.72 : 0.36}
          />
        ),
      )}
    </svg>
  );
});
