/**
 * Shared contract for the specialist engines: stormwater, metalwork, joinery,
 * HVAC, pools, lifts, geotechnics and formwork.
 *
 * Every engine returns measured lines with the arithmetic behind each one,
 * pass/fail design checks, warnings, the assumptions it made and a short
 * summary. None of them claims code compliance: they are preliminary design
 * and takeoff aids whose inputs (rainfall, soil parameters, design codes) come
 * from the user and whose results a qualified professional confirms.
 */

export interface TakeoffLine {
  /** Stable key, unique within one result. */
  key: string;
  label: string;
  quantity: number;
  unit: string;
  /** BOQ section the line belongs to. */
  category: string;
  /** The arithmetic or rule that produced the quantity. */
  basis: string;
}

export interface DesignCheck {
  label: string;
  pass: boolean;
  detail: string;
}

export interface SummaryItem {
  label: string;
  value: number;
  unit: string;
}

export interface SpecialistResult {
  lines: TakeoffLine[];
  checks: DesignCheck[];
  warnings: string[];
  assumptions: string[];
  summary: SummaryItem[];
}

/** Input the engine cannot work with; the message is shown to the user. */
export class SpecialistInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpecialistInputError";
  }
}

export function round(value: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round((value + Number.EPSILON) * f) / f;
}

const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

export function requirePositive(
  value: number | null | undefined,
  label: string,
): number {
  if (!finite(value) || value <= 0)
    throw new SpecialistInputError(
      `${label} must be a number greater than zero.`,
    );
  return value;
}

export function requireNonNegative(
  value: number | null | undefined,
  label: string,
): number {
  if (!finite(value) || value < 0)
    throw new SpecialistInputError(
      `${label} must be zero or a positive number.`,
    );
  return value;
}

export function requireInRange(
  value: number | null | undefined,
  label: string,
  min: number,
  max: number,
): number {
  if (!finite(value) || value < min || value > max)
    throw new SpecialistInputError(
      `${label} must be between ${min} and ${max}.`,
    );
  return value;
}

/** A user-supplied optional figure, or the stated fallback when blank. */
export function optionalNumber(
  value: number | null | undefined,
  fallback: number,
): number {
  return finite(value) ? value : fallback;
}

/** Parse "110, 160, 200" into sorted positive numbers; blank gives the fallback. */
export function parseList(
  text: string | undefined | null,
  fallback: number[],
): number[] {
  if (!text || !text.trim()) return [...fallback].sort((a, b) => a - b);
  const values = text
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map(Number);
  if (values.some((v) => !Number.isFinite(v) || v <= 0))
    throw new SpecialistInputError(
      `Could not read the list "${text}": use positive numbers separated by commas.`,
    );
  return [...new Set(values)].sort((a, b) => a - b);
}

export interface StockCutPlan {
  /** Stock lengths to buy. */
  bars: number;
  /** Pieces longer than the stock length (need a splice or a longer stock). */
  overLength: number[];
  totalLength: number;
  pieces: number;
}

/**
 * First-fit decreasing cutting of pieces from stock lengths with a saw kerf.
 * Pieces longer than the stock are reported, never split silently.
 */
export function planStockCuts(
  pieces: number[],
  stock: number,
  kerf = 0,
): StockCutPlan {
  const sorted = pieces.filter((p) => p > 0).sort((a, b) => b - a);
  const bins: number[] = [];
  const overLength: number[] = [];
  let total = 0;
  for (const p of sorted) {
    total += p;
    if (p > stock + 1e-9) {
      overLength.push(p);
      continue;
    }
    let placed = false;
    for (let i = 0; i < bins.length; i++) {
      const need = bins[i] > 0 ? p + kerf : p;
      if (bins[i] + need <= stock + 1e-9) {
        bins[i] += need;
        placed = true;
        break;
      }
    }
    if (!placed) bins.push(p);
  }
  return {
    bars: bins.length,
    overLength,
    totalLength: round(total, 3),
    pieces: sorted.length,
  };
}
