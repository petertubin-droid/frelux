/**
 * The shared page arrangement.
 *
 * Taken from the Live Material Price Index page, which is the arrangement the
 * owner asked every catalogue page to follow: a header (breadcrumb, category
 * label, heading, one-line lead) owned by PageHeader or ToolShell, then an
 * explanation callout, then a row of three summary figures, then a labelled
 * filter row, then content sections in the same card treatment.
 *
 * These blocks exist so the arrangement is one implementation rather than a
 * copy per page. A page that renders them cannot drift from the others: the
 * spacing, the card border, the label case and the control height all come
 * from here.
 *
 * Every label is passed in already translated by the calling page, because the
 * pages own their own copy and their own catalogue entries.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** The body of a page: one width, one horizontal rhythm, one bottom gap. */
export function PageBody({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-h-screen bg-background ${className}`.trim()}>
      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">{children}</div>
    </div>
  );
}

/**
 * The explanation callout that sits directly under the header. It states how
 * the page works and what it will not do, with any links the reader needs
 * beside it.
 */
export function InfoCallout({
  children,
  links = [],
}: {
  children: ReactNode;
  links?: Array<{ label: string; to: string }>;
}) {
  return (
    <div className="mt-6 rounded-xl border border-border/70 bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{children}</p>
      {links.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {links.map((link) => (
            <Link
              key={link.to}
              className="text-primary hover:underline"
              to={link.to}
            >
              {link.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** One summary figure: a small label, the figure, and how it was arrived at. */
export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/** Three figures across, stacked on a phone. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="mt-6 grid gap-3 sm:grid-cols-3">{children}</div>;
}

/** A labelled control row: filters on a wide screen, stacked on a phone. */
export function FilterRow({
  children,
  className = "mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr]",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

/** One labelled control in the filter row. */
export function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

/** The control styling the filter row uses, so a select and an input match. */
export const filterControlClass =
  "h-11 w-full rounded-lg border border-border/70 bg-card px-3 text-sm";

/**
 * A content section: the card every block below the filters sits in, with an
 * optional heading and an optional line of explanation.
 */
export function SectionCard({
  title,
  description,
  id,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-border/70 bg-card p-4 sm:p-5 ${className}`.trim()}
      aria-labelledby={title && id ? id : undefined}
    >
      {title ? (
        <h2
          id={id}
          className="text-sm font-bold uppercase tracking-wide text-muted-foreground"
        >
          {title}
        </h2>
      ) : null}
      {description ? (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      ) : null}
      <div className={title || description ? "mt-3" : ""}>{children}</div>
    </section>
  );
}
