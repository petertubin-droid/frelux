/**
 * The checks a plan must pass before it is handed on. Moved out of src/pages/PlanStudio.tsx.
 */
import { drawerSectionClass } from "@/lib/plans/board-view";
import { type BoardView } from "@/lib/plans/use-board-view";
import { type PresetIssue } from "@/lib/plans/preset-document";

export interface ChecksSectionProps {
  boardView: BoardView;
  errors: PresetIssue[];
  issues: PresetIssue[];
}

export function ChecksSection({
  boardView,
  errors,
  issues,
}: ChecksSectionProps) {
  return (
    <section
      data-tutorial="checks"
      className={drawerSectionClass(boardView.viewport)}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Checks
      </h2>
      {issues.length === 0 ? (
        <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
          The drawing passes every check: no overlapping rooms, no room narrower
          than its use allows, and every room touches the plan.
        </p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm">
          {issues.map((issue, index) => (
            <li
              key={`${issue.code}-${index}`}
              className={
                issue.level === "error"
                  ? "text-red-700 dark:text-red-400"
                  : "text-amber-700 dark:text-amber-400"
              }
            >
              {issue.level === "error" ? "Error: " : "Check: "}
              {issue.message}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {errors.length === 0
          ? "Ready to save and measure."
          : `${errors.length} error${errors.length === 1 ? "" : "s"} to fix before this plan is buildable.`}
      </p>
    </section>
  );
}
