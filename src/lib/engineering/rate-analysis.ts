/**
 * A unit rate built up from its parts.
 *
 * A rate is not a price list entry: it is material, labour and plant per unit,
 * plus overheads, plus profit. Overheads are applied to the direct cost and
 * profit to the cost including overheads, which is the order a bill of
 * quantities expects, and the build-up is printed so a client can audit it.
 */

export interface RateAnalysisInput {
  /** Material cost per unit. */
  material: number;
  /** Labour cost per unit. */
  labour: number;
  /** Plant cost per unit. Defaults to zero. */
  plant?: number;
  /** Overheads, percent of the direct cost. Defaults to 10. */
  overhead_pct?: number;
  /** Profit, percent of the direct cost plus overheads. Defaults to 10. */
  profit_pct?: number;
  /** Quantity to price. Defaults to one unit. */
  quantity?: number;
}

export interface RateAnalysisResult {
  direct: number;
  overhead: number;
  profit: number;
  rate: number;
  quantity: number;
  total: number;
  derivation: string[];
}

export function rateAnalysis(input: RateAnalysisInput): RateAnalysisResult {
  const { material, labour } = input;
  const plant = input.plant ?? 0;
  for (const [name, value] of Object.entries({
    Material: material,
    Labour: labour,
    Plant: plant,
  })) {
    if (!Number.isFinite(value)) throw new Error(`${name} must be a number.`);
    if (value < 0) throw new Error(`${name} cannot be negative.`);
  }
  const overheadPct = input.overhead_pct ?? 10;
  const profitPct = input.profit_pct ?? 10;
  if (overheadPct < 0 || profitPct < 0)
    throw new Error("Percentages cannot be negative.");
  const quantity = input.quantity ?? 1;
  if (!(quantity > 0)) throw new Error("Quantity must be greater than zero.");

  const direct = material + labour + plant;
  if (!(direct > 0))
    throw new Error("Enter a material, labour or plant cost.");
  const overhead = direct * (overheadPct / 100);
  const profit = (direct + overhead) * (profitPct / 100);
  const rate = direct + overhead + profit;
  // A bill of quantities prices the quantity at the rate it prints, so the
  // total is the rounded rate times the quantity. Multiplying the unrounded
  // rate gave totals the printed rate could not reproduce (33.33 x 3 = 100.00).
  const printedRate = round(rate, 2);
  const total = round(printedRate * quantity, 2);

  return {
    direct: round(direct, 2),
    overhead: round(overhead, 2),
    profit: round(profit, 2),
    rate: printedRate,
    quantity,
    total,
    derivation: [
      `Direct = material ${round(material, 2)} + labour ${round(labour, 2)} + plant ${round(plant, 2)} = ${round(direct, 2)}`,
      `Overheads = ${overheadPct} percent of ${round(direct, 2)} = ${round(overhead, 2)}`,
      `Profit = ${profitPct} percent of (${round(direct, 2)} + ${round(overhead, 2)}) = ${round(profit, 2)}`,
      `Rate = ${printedRate} per unit, and ${quantity} units = ${total}`,
    ],
  };
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
