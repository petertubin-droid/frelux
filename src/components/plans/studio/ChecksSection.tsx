/**
 * The checks a plan must pass before it is handed on. Moved out of src/pages/PlanStudio.tsx.
 *
 * Each finding carries an icon as well as its colour and its word ("Error",
 * "Check"), so it reads without colour. An empty plan is not an error the
 * visitor made: it is shown as the first step, in neutral ink, not in red.
 */
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { type BoardView } from "@/lib/plans/use-board-view";
import { type PresetIssue } from "@/lib/plans/preset-document";

export interface ChecksSectionProps {
  boardView: BoardView;
  errors: PresetIssue[];
  issues: PresetIssue[];
}

/** The plan has nothing drawn yet: the only finding is "add a room". */
export function isEmptyPlanFinding(issues: PresetIssue[]): boolean {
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
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Checks
        </h2>
        {!empty ? (
          <span
            data-testid="checks-summary"
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
              errors.length > 0
                ? "bg-red-500/10 text-red-700 dark:text-red-400"
                : warnings > 0
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {errors.length > 0
              ? `${errors.length} to fix`
              : warnings > 0
                ? `${warnings} to review`
                : "All clear"}
          </span>
        ) : null}
      </div>
      {issues.length === 0 ? (
        <p className="mt-2 flex gap-2 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            The drawing passes every check: no overlapping rooms, no room
            narrower than its use allows, and every room touches the plan.
          </span>
        </p>
      ) : empty ? (
        <p
          data-check-level="start"
          className="mt-2 flex gap-2 text-sm text-muted-foreground"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{issues[0].message}</span>
        </p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm">
          {issues.map((issue, index) => {
            const Icon = issue.level === "error" ? XCircle : AlertTriangle;
            return (
              <li
                key={`${issue.code}-${index}`}
                data-check-level={issue.level}
                className={`flex gap-2 ${
                  issue.level === "error"
                    ? "text-red-700 dark:text-red-400"
                    : "text-amber-700 dark:text-amber-400"
                }`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {issue.level === "error" ? "Error: " : "Check: "}
                  {issue.message}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {empty
          ? "The checks run as soon as the first room is on the board."
          : errors.length === 0
            ? "Ready to save and measure."
            : `${errors.length} error${errors.length === 1 ? "" : "s"} to fix before this plan is buildable.`}
      </p>
    </section>
  );
}
