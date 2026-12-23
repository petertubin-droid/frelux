/**
 * Diaspora tracker: how stored values are shown to a person.
 *
 * Stored values stay as the database keeps them (`land_development`,
 * `2026-12-02`); these helpers turn them into words and dates in the reader's
 * language. Pure functions, so the page and its tests share one rule.
 */

/** English labels for stored keys; the page passes each through t(). */
export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  material: "Materials",
  labour: "Labour",
  transport: "Transport",
  equipment: "Equipment",
  professional_fees: "Professional fees",
  contractor_payment: "Contractor payment",
  misc: "Other",
};

export const EXPENSE_STATUS_LABELS: Record<string, string> = {
  submitted: "Awaiting approval",
  approved: "Approved",
  rejected: "Rejected",
};

export const REPORT_STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  approved: "Approved",
  reviewed: "Reviewed",
  rejected: "Rejected",
};

export const MILESTONE_STATUS_LABELS: Record<string, string> = {
  pending: "Not submitted",
  submitted: "Submitted",
  approved: "Approved",
  disputed: "Disputed",
};

export const EVIDENCE_KIND_LABELS: Record<string, string> = {
  progress: "Progress photo",
  material: "Material on site",
  inspection: "Inspection",
  receipt: "Receipt",
  video: "Video",
};

export const PAYMENT_METHODS = [
  "Bank transfer",
  "Cash",
  "Mobile money",
  "Card",
  "Cheque",
] as const;

export const ACTIVITY_LABELS: Record<string, string> = {
  daily_report_submitted: "Daily report submitted",
  expense_submitted: "Expense submitted",
  expense_approved: "Expense approved",
  expense_rejected: "Expense rejected",
  delivery_recorded: "Delivery recorded",
  evidence_uploaded: "Evidence uploaded",
  evidence_removed: "Evidence removed",
  milestone_submitted: "Milestone submitted",
  milestone_approved: "Milestone approved",
  milestone_disputed: "Milestone disputed",
  invitation_created: "Invitation created",
  invitation_accepted: "Invitation accepted",
};

/** A known key's English label, or the key with its underscores spaced. */
export function labelFor(labels: Record<string, string>, key: unknown): string {
  const k = String(key ?? "");
  return labels[k] ?? k.replace(/_/g, " ");
}

/** Replaces {name} placeholders in a translated sentence. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A calendar day ("2026-12-02") in the reader's locale. A bare day is read as
 * that day where the reader is, never as UTC midnight, which showed
 * 1 December to a sponsor in New York for a report dated 2 December.
 */
export function formatDay(value: unknown, localeTag: string): string {
  if (value == null || value === "") return "";
  const raw = String(value);
  const day = DAY_ONLY.exec(raw);
  const date = day
    ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
    : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  try {
    return new Intl.DateTimeFormat(localeTag, { dateStyle: "medium" }).format(
      date,
    );
  } catch {
    return raw;
  }
}

/** A moment (a stored timestamp) with its time, in the reader's locale. */
export function formatMoment(value: unknown, localeTag: string): string {
  if (value == null || value === "") return "";
  const raw = String(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  try {
    return new Intl.DateTimeFormat(localeTag, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return raw;
  }
}
