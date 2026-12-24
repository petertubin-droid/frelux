/**
 * The drafting-application chrome around Plan Studio: the window's title bar,
 * the tool palette's groups and buttons, the inspector's collapsible groups and
 * the board's rulers. Presentation only; every action stays in PlanStudio.
 */
import { memo, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { rulerTicks } from "@/lib/plans/studio-layout";

/** Three window lights, as on a desktop drafting app. Decorative. */
export function WindowLights() {
  return (
    <span aria-hidden className="hidden shrink-0 items-center gap-1.5 sm:flex">
      <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
      <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
      <span className="h-3 w-3 rounded-full bg-[#28c840]" />
    </span>
  );
}

/** A named group in the tool palette ("Drafting tools", "Outdoor"…). */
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
    <div role="group" aria-label={title} className="space-y-2">
      <p
        className={
          showTitle
            ? "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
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
 * A palette tile's name. Beside the icon where the rail is wide; where it is
 * narrow (a phone, the stacked workspace) a short caption under the icon, so
 * no tile is ever an unnamed icon on a touch screen with no hover tooltip.
 */
export function ToolLabel({
  children,
  show,
  caption,
}: {
  children: ReactNode;
  show: boolean;
  /** Shorter text for the narrow caption; defaults to the full name. */
  caption?: ReactNode;
}) {
  if (show) return <span className="truncate">{children}</span>;
  // The caption is for the eye; the full name stays the accessible name.
  return (
    <>
      <span
        aria-hidden
        data-tool-caption
        className="line-clamp-2 w-full text-center text-[10px] font-medium leading-tight text-muted-foreground"
      >
        {caption ?? children}
      </span>
      <span className="sr-only">{children}</span>
    </>
  );
}

/**
 * A collapsible inspector group with an uppercase header, the way a drafting
 * app's inspector reads. Closed content is hidden, not unmounted, so editing
 * state inside a section survives a collapse.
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
      className="border-b border-border/80 last:border-b-0"
    >
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/90 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          {title}
          <ChevronDown
            aria-hidden
            className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
          />
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="space-y-3 px-3 pb-4">
        {children}
      </div>
    </div>
  );
}

/** A ruler strip along the top or left of the board. Decorative. */
/**
 * Memoised: its two props never change, yet it was redrawn, 240 tick lines,
 * on every pointer step of every drag because the studio re-renders then.
 */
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
          ? "pointer-events-none block h-4 w-full text-muted-foreground"
          : "pointer-events-none block h-full w-4 text-muted-foreground"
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
            y1={tick.major ? 4 : 10}
            y2={16}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.8 : 0.45}
          />
        ) : (
          <line
            key={tick.at}
            y1={tick.at}
            y2={tick.at}
            x1={tick.major ? 4 : 10}
            x2={16}
            stroke="currentColor"
            strokeWidth={tick.major ? 1 : 0.6}
            opacity={tick.major ? 0.8 : 0.45}
          />
        ),
      )}
    </svg>
  );
});
