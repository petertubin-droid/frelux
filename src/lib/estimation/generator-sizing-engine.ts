/**
 * Generator sizing from a load list.
 *
 * The estimator on /generator deliberately never sizes a set: the owner picks a
 * bracket and the engine prices it. That leaves the hardest question, "what
 * size do I need", answered by guesswork in the market, where a set is sold by
 * kVA and the load is known in watts of appliances. This engine answers it from
 * the appliance list, and states every rule it used:
 *
 * - Running load is the sum of each appliance's watts times its quantity.
 * - Starting surge is the running load plus the extra draw of the largest motor
 *   starting last, because motors are not switched on at the same instant. A
 *   motor's start factor is the multiple of its running current it draws while
 *   accelerating, typically 3 for a direct-on-line pump or compressor.
 * - kVA is kW divided by the power factor, and both the running load and the
 *   surge carry the user's margin.
 * - A set carries its rating continuously and roughly 1.5 times its rating for
 *   a few seconds, so the smallest standard size that covers the running load
 *   and keeps the surge inside 1.5 times the rating is the recommendation.
 */

export interface ApplianceLoad {
  name: string;
  /** Running watts of one unit. */
  watts: number;
  quantity: number;
  /** Multiple of running current drawn at start: 1 for resistive loads. */
  startFactor: number;
}

export interface GeneratorSizingInput {
  loads: ApplianceLoad[];
  /** Power factor of the load, 0.8 by default for mixed domestic load. */
  powerFactor?: number;
  /** Design margin on the running load, percent. */
  marginPercent?: number;
  /** Supply voltage, phase to neutral. */
  voltage?: number;
  phases?: 1 | 3;
}

export interface ApplianceLine {
  name: string;
  quantity: number;
  watts: number;
  startFactor: number;
  runningW: number;
  startW: number;
}

export interface SizingCheck {
  label: string;
  pass: boolean;
  detail: string;
}

export interface GeneratorSizingResult {
  ok: boolean;
  errors: string[];
  lines: ApplianceLine[];
  runningW: number;
  runningKw: number;
  runningKva: number;
  surgeW: number;
  surgeKva: number;
  /** The running kVA with the margin applied: the continuous duty asked for. */
  requiredKva: number;
  /** The surge kVA with the margin applied. */
  requiredSurgeKva: number;
  /** Standard size that covers both, kVA. */
  recommendedKva: number;
  /** The largest size this engine will recommend, kVA. */
  ladderMaxKva: number;
  /** Running current at the stated voltage and phase. */
  amps: number;
  checks: SizingCheck[];
  warnings: string[];
  assumptions: string[];
}

/** Sizes sets are actually built and sold in, kVA. */
export const GENERATOR_KVA_LADDER = [
  1.5, 2, 3, 3.5, 5, 6, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125,
  150, 200, 250, 300, 400, 500,
] as const;

/** How far above its rating a set will carry a starting surge, for seconds. */
export const SURGE_MULTIPLE = 1.5;

const round = (v: number, dp = 2) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

export function calculateGeneratorSizing(
  input: GeneratorSizingInput,
): GeneratorSizingResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [];
  const checks: SizingCheck[] = [];

  const pf = input.powerFactor ?? 0.8;
  const margin = input.marginPercent ?? 20;
  const voltage = input.voltage ?? 230;
  const phases = input.phases ?? 1;

  if (!Number.isFinite(pf) || pf < 0.5 || pf > 1)
    errors.push("Power factor must be between 0.5 and 1.");
  if (!Number.isFinite(margin) || margin < 0 || margin > 100)
    errors.push("Design margin must be between 0 and 100 percent.");
  if (!Number.isFinite(voltage) || voltage < 100 || voltage > 500)
    errors.push("Voltage must be between 100 and 500 V.");

  const rows = (input.loads ?? []).filter(
    (l) => l && (Number(l.watts) > 0 || Number(l.quantity) > 0),
  );
  if (rows.length === 0)
    errors.push("Add at least one appliance to the load list.");

  const lines: ApplianceLine[] = [];
  for (const l of rows) {
    const watts = Number(l.watts);
    const quantity = Number(l.quantity);
    const startFactor = Number(l.startFactor);
    if (!Number.isFinite(watts) || watts <= 0) {
      errors.push(`${l.name || "An appliance"}: enter the running watts.`);
      continue;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors.push(`${l.name || "An appliance"}: enter how many.`);
      continue;
    }
    if (!Number.isFinite(startFactor) || startFactor < 1 || startFactor > 8) {
      errors.push(
        `${l.name || "An appliance"}: the start factor must be between 1 and 8.`,
      );
      continue;
    }
    const runningW = watts * quantity;
    lines.push({
      name: l.name || "Appliance",
      quantity,
      watts,
      startFactor,
      runningW: round(runningW),
      startW: round(runningW * startFactor),
    });
  }

  if (errors.length > 0)
    return {
      ok: false,
      errors,
      lines,
      runningW: 0,
      runningKw: 0,
      runningKva: 0,
      surgeW: 0,
      surgeKva: 0,
      requiredKva: 0,
      requiredSurgeKva: 0,
      recommendedKva: 0,
      ladderMaxKva: GENERATOR_KVA_LADDER[GENERATOR_KVA_LADDER.length - 1],
      amps: 0,
      checks,
      warnings,
      assumptions,
    };

  const runningW = lines.reduce((a, l) => a + l.runningW, 0);
  // Only the biggest motor is assumed to be starting as the set takes load.
  const largestExtra = lines.reduce(
    (a, l) => Math.max(a, l.watts * (l.startFactor - 1)),
    0,
  );
  const surgeW = runningW + largestExtra;

  const marginFactor = 1 + margin / 100;
  const runningKva = runningW / 1000 / pf;
  const surgeKva = surgeW / 1000 / pf;
  const requiredKva = runningKva * marginFactor;
  const requiredSurgeKva = surgeKva * marginFactor;

  const recommended =
    GENERATOR_KVA_LADDER.find(
      (kva) => kva >= requiredKva && SURGE_MULTIPLE * kva >= requiredSurgeKva,
    ) ?? GENERATOR_KVA_LADDER[GENERATOR_KVA_LADDER.length - 1];

  const amps =
    phases === 3
      ? runningW / (pf * voltage * Math.sqrt(3))
      : runningW / (pf * voltage);

  checks.push({
    label: "Running load inside the set's rating",
    pass: recommended >= requiredKva,
    detail: `${round(requiredKva)} kVA needed continuously, ${recommended} kVA available.`,
  });
  checks.push({
    label: "Starting surge inside 1.5 times the rating",
    pass: SURGE_MULTIPLE * recommended >= requiredSurgeKva,
    detail: `${round(requiredSurgeKva)} kVA at start against ${round(SURGE_MULTIPLE * recommended)} kVA momentary.`,
  });

  // The surge decided the size when a set sized on the running load alone
  // would have been smaller than the one recommended.
  const runningOnly =
    GENERATOR_KVA_LADDER.find((kva) => kva >= requiredKva) ?? recommended;
  const surgeLimited = recommended > runningOnly;
  if (surgeLimited)
    warnings.push(
      `The starting surge, not the running load, decides this size: ${round(requiredSurgeKva)} kVA at start against ${round(requiredKva)} kVA running. A soft starter or a smaller pump would let you buy a smaller set.`,
    );
  if (largestExtra === 0)
    warnings.push(
      "No appliance in this list has a starting surge. Motors, pumps, compressors and air conditioners draw about three times their running current for a moment, so add them with a start factor of 3 if the list is not complete.",
    );
  if (recommended === GENERATOR_KVA_LADDER[GENERATOR_KVA_LADDER.length - 1])
    warnings.push(
      `The load exceeds the largest size this engine recommends (${recommended} kVA). A paralleled set or a load study by an electrical engineer is the next step.`,
    );
  if (pf < 0.7)
    warnings.push(
      `A power factor of ${pf} is low for a domestic list. Motors and older fluorescent fittings pull it down, and every kVA you buy is spent partly on reactive current.`,
    );

  assumptions.push(
    `Power factor ${pf}, design margin ${margin}%, supply ${voltage} V ${phases === 3 ? "three phase" : "single phase"}.`,
    "Only the largest motor is assumed to start at the instant the set takes load; the rest are already running.",
    `A set carries about ${SURGE_MULTIPLE} times its rating for a few seconds; the recommendation keeps the surge inside that.`,
    "Sizing only. Cable, earthing, changeover and protection are a separate design, and a set with a continuous rating above the list is never wrong.",
  );

  return {
    ok: true,
    errors,
    lines,
    runningW: round(runningW),
    runningKw: round(runningW / 1000),
    runningKva: round(runningKva),
    surgeW: round(surgeW),
    surgeKva: round(surgeKva),
    requiredKva: round(requiredKva),
    requiredSurgeKva: round(requiredSurgeKva),
    recommendedKva: recommended,
    ladderMaxKva: GENERATOR_KVA_LADDER[GENERATOR_KVA_LADDER.length - 1],
    amps: round(amps, 1),
    checks,
    warnings,
    assumptions,
  };
}

/**
 * The bracket the estimator on /generator can price, from a recommended size.
 * The estimator carries four sizes, so a recommendation between them rounds up
 * to the next one on sale.
 */
export function bracketForKva(recommendedKva: number): 10 | 20 | 30 | 50 {
  if (recommendedKva <= 10) return 10;
  if (recommendedKva <= 20) return 20;
  if (recommendedKva <= 30) return 30;
  return 50;
}
