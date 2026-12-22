/**
 * Preliminaries, built up rather than waved at.
 *
 * A preliminaries lump is the least defensible line in most bills: a percentage
 * of the works with nothing behind it. The items behave differently, so they are
 * costed differently:
 *
 *   time-related   site staff, site facilities, plant standing  x duration
 *   fixed          insurance, performance bond, handover        once, or as a
 *                  percentage of the contract sum
 *   percentage     anything the caller prices as a share of the works
 *
 *   site staff      = staff count x rate per week x weeks
 *   facilities      = weekly facilities cost x weeks
 *   plant standing  = weekly standing cost x weeks
 *   insurance       = contract sum x insurance percentage / 100
 *   bond            = contract sum x bond percentage / 100
 *   handover        = allowance
 *   total           = time-related + fixed + percentage items
 *
 * The grouping follows the NRM2 and BESMM4 practice of separating time-related
 * from fixed and percentage preliminaries, because only the time-related ones
 * change when the programme moves. Rates are inputs: this module does arithmetic
 * on a programme, it does not claim to know what a site manager costs.
 */

export interface PreliminariesInput {
  /** Measured works total the percentage items are calculated on. */
  measured_works_total: number;
  /** Programme length, weeks. */
  weeks: number;
  /** Site staff on the payroll for the duration. */
  staff_count?: number;
  /** Cost per staff member per week. */
  staff_rate_per_week?: number;
  /** Site facilities (office, store, welfare, water, power) per week. */
  facilities_per_week?: number;
  /** Plant standing per week. */
  plant_standing_per_week?: number;
  /** Insurance, as a percentage of the works: 0.5 means half a per cent. */
  insurance_pct?: number;
  /** Performance bond, as a percentage of the works. */
  bond_pct?: number;
  /** Cleaning and handover allowance, fixed. */
  handover_allowance?: number;
  /**
   * How a money amount is written in the item bases, e.g. with the caller's
   * currency symbol and thousands separators. Defaults to the plain number.
   */
  format_money?: (amount: number) => string;
}

export interface PreliminariesItem {
  label: string;
  basis: string;
  amount: number;
  group: "time_related" | "fixed" | "percentage";
}

export interface PreliminariesResult {
  items: PreliminariesItem[];
  time_related_total: number;
  fixed_total: number;
  percentage_total: number;
  total: number;
  /** Total as a fraction of the measured works. */
  percent_of_works: number;
  expression: string;
}

function nonNegative(value: number | undefined, label: string): number {
  const v = value ?? 0;
  if (!Number.isFinite(v) || v < 0) {
    throw new Error(`${label} cannot be negative.`);
  }
  return v;
}

export function preliminaries(input: PreliminariesInput): PreliminariesResult {
  if (
    !Number.isFinite(input.measured_works_total) ||
    input.measured_works_total <= 0
  ) {
    throw new Error("Measured works total must be a positive number.");
  }
  const weeks = nonNegative(input.weeks, "Programme weeks");
  const staffCount = nonNegative(input.staff_count, "Staff count");
  const staffRate = nonNegative(input.staff_rate_per_week, "Staff rate");
  const facilities = nonNegative(
    input.facilities_per_week,
    "Facilities per week",
  );
  const standing = nonNegative(
    input.plant_standing_per_week,
    "Plant standing per week",
  );
  const insurancePct = nonNegative(input.insurance_pct, "Insurance percentage");
  const bondPct = nonNegative(input.bond_pct, "Bond percentage");
  const handover = nonNegative(input.handover_allowance, "Handover allowance");

  const fm = input.format_money ?? ((n: number) => String(n));
  const items: PreliminariesItem[] = [];
  const staff = staffCount * staffRate * weeks;
  if (staff > 0) {
    items.push({
      label: "Site staff",
      basis: `${staffCount} x ${fm(staffRate)} per week x ${weeks} weeks`,
      amount: staff,
      group: "time_related",
    });
  }
  const facilityCost = facilities * weeks;
  if (facilityCost > 0) {
    items.push({
      label: "Site facilities",
      basis: `${fm(facilities)} per week x ${weeks} weeks`,
      amount: facilityCost,
      group: "time_related",
    });
  }
  const standingCost = standing * weeks;
  if (standingCost > 0) {
    items.push({
      label: "Plant standing",
      basis: `${fm(standing)} per week x ${weeks} weeks`,
      amount: standingCost,
      group: "time_related",
    });
  }
  const insurance = (input.measured_works_total * insurancePct) / 100;
  if (insurance > 0) {
    items.push({
      label: "Insurance",
      basis: `${insurancePct.toFixed(2)}% of works`,
      amount: insurance,
      group: "percentage",
    });
  }
  const bond = (input.measured_works_total * bondPct) / 100;
  if (bond > 0) {
    items.push({
      label: "Performance bond",
      basis: `${bondPct.toFixed(2)}% of works`,
      amount: bond,
      group: "percentage",
    });
  }
  if (handover > 0) {
    items.push({
      label: "Cleaning and handover",
      basis: "fixed allowance",
      amount: handover,
      group: "fixed",
    });
  }

  const sumOf = (group: PreliminariesItem["group"]) =>
    items
      .filter((item) => item.group === group)
      .reduce((t, i) => t + i.amount, 0);

  const timeRelated = sumOf("time_related");
  const fixed = sumOf("fixed");
  const percentage = sumOf("percentage");
  const total = timeRelated + fixed + percentage;

  return {
    items,
    time_related_total: timeRelated,
    fixed_total: fixed,
    percentage_total: percentage,
    total,
    percent_of_works: total / input.measured_works_total,
    expression:
      `time-related ${timeRelated.toFixed(2)} + fixed ${fixed.toFixed(2)} + ` +
      `percentage ${percentage.toFixed(2)} = ${total.toFixed(2)}, ` +
      `${((total / input.measured_works_total) * 100).toFixed(2)}% of the measured works`,
  };
}
