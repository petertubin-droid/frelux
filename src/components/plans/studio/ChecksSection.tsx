/**
 * Live geometric and buildability checks for the drawing.
 * Moved out of src/pages/PlanStudio.tsx.
 */
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { type BoardViewState } from "@/lib/plans/use-board-view";
import { type PresetIssue } from "@/lib/plans/preset-document";

export interface ChecksSectionProps {
  boardView: BoardViewState;
  errors: PresetIssue[];
  issues: PresetIssue[];
}

function isEmptyPlanFinding(issues: PresetIssue[]): boolean {
  return issues.length === 1 && issues[0].code === "no-rooms";
}

export function ChecksSection({
  boardView,
  errors,
  issues,
}: ChecksSectionProps) {
  const empty = isEmptyPlanFinding(issues);
  const warnings = issues.length - errors.length;
  return (
    <section
      data-tutorial="checks"
      className={drawerSectionClass(boardView.viewport)}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
          Checks
        </h2>
        {!empty ? (
          <span
            data-testid="checks-summary"
            className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
              errors.length > 0
                ? "text-red-400"
                : warnings > 0
                  ? "text-amber-300"
                  : "text-emerald-400"
            }`}
          >
            {errors.length > 0 ? (
              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
            ) : warnings > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
            )}
            {errors.length > 0
              ? `${errors.length} to fix`
              : warnings > 0
                ? `${warnings} to review`
                : "All clear"}
          </span>
        ) : null}
      </div>
      {issues.length === 0 ? (
        <p className="mt-2.5 flex gap-2 text-xs leading-relaxed text-emerald-400">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            The drawing passes every check: no overlapping rooms, no room
            narrower than its use allows, and every room touches the plan.
          </span>
        </p>
      ) : empty ? (
        <p
          data-check-level="start"
          className="mt-2.5 flex gap-2 text-xs leading-relaxed text-muted-foreground"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{issues[0].message}</span>
        </p>
      ) : (
        <ul className="mt-2.5 divide-y divide-border/60 text-xs">
          {issues.map((issue, index) => {
            const Icon = issue.level === "error" ? XCircle : AlertTriangle;
            return (
              <li
                key={`${issue.code}-${index}`}
                data-check-level={issue.level}
                className={`flex gap-2 py-2 first:pt-0 last:pb-0 ${
                  issue.level === "error"
                    ? "text-red-400"
                    : "text-amber-300"
                }`}
              >
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="leading-relaxed">
                  <strong className="font-semibold">
                    {issue.level === "error" ? "Error: " : "Check: "}
                  </strong>
                  {issue.message}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground tabular-nums">
        {empty
          ? "The checks run as soon as the first room is on the board."
          : errors.length === 0
            ? "Ready to save and measure."
            : `${errors.length} error${errors.length === 1 ? "" : "s"} to fix before this plan is buildable.`}
      </p>
    </section>
  );
}
