import type { ReactNode } from "react";

/**
 * The frame every specialist drawing sits in: a titled card with a one-line
 * caption under the figure, so a drawing is never shown without saying what
 * it is drawn to and what it leaves out.
 */
export default function VisualCard({
  title,
  caption,
  testId,
  legend,
  children,
}: {
  title: string;
  caption: string;
  testId: string;
  /**
   * The figure's key values as text, so they stay readable on a phone where
   * the drawing's own labels shrink with it.
   */
  legend?: { label: string; value: string }[];
  children: ReactNode;
}) {
  return (
    <figure
      data-testid={testId}
      className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <div className="mt-3 overflow-hidden rounded-xl bg-muted/40">
        {children}
      </div>
      {legend && legend.length ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {legend.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-border/50 bg-background/60 px-3 py-2"
            >
              <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {item.label}
              </dt>
              <dd className="text-sm font-semibold tabular-nums text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <figcaption className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}
