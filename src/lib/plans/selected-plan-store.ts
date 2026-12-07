/**
 * Which design plan the visitor chose.
 *
 * The building's dimensions already persist in `frelux.building-size.v1`, but the
 * plan behind them did not, so a reload left the numbers and forgot the plan:
 * the bar could no longer say what was loaded, and the estimator could not
 * preselect it. This stores the identity beside the dimensions, validated on
 * read like the building itself, so a hand-edited value is discarded rather than
 * trusted.
 */

export const SELECTED_PLAN_STORAGE_KEY = "frelux.building-plan.v1";

export interface SelectedPlan {
  /** Catalogue plan id, e.g. "2br-bungalow-standard-a". */
  planId: string;
  /** Catalogue building type key the plan belongs to. */
  typeKey: string;
  /** Human label, for the bar and the estimator's selector. */
  label: string;
}

export function parseSelectedPlan(raw: string | null): SelectedPlan | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const candidate = parsed as Partial<SelectedPlan>;
  if (
    typeof candidate.planId !== "string" ||
    typeof candidate.typeKey !== "string" ||
    typeof candidate.label !== "string"
  ) {
    return null;
  }
  if (!candidate.planId || !candidate.typeKey) return null;
  return {
    planId: candidate.planId,
    typeKey: candidate.typeKey,
    label: candidate.label,
  };
}

export function readSelectedPlan(): SelectedPlan | null {
  if (typeof window === "undefined") return null;
  try {
    return parseSelectedPlan(
      window.localStorage.getItem(SELECTED_PLAN_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

export function rememberSelectedPlan(plan: SelectedPlan | null): void {
  if (typeof window === "undefined") return;
  try {
    if (plan) {
      window.localStorage.setItem(
        SELECTED_PLAN_STORAGE_KEY,
        JSON.stringify(plan),
      );
    } else {
      window.localStorage.removeItem(SELECTED_PLAN_STORAGE_KEY);
    }
  } catch {
    // Private mode or a full quota: the session still works in memory.
  }
}
