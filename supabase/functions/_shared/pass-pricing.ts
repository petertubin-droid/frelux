// One price list for the Project Pass, shared by the checkouts that charge it
// and the function that issues it, so the two can never disagree.
export const PASS_PRICE_USD_CENTS: Record<number, number> = {
  7: 499,
  30: 1500,
};

/** Dollars for a pass length, or null when that length is not sold. */
export function passPriceUsd(days: number): number | null {
  const cents = PASS_PRICE_USD_CENTS[days];
  return cents ? cents / 100 : null;
}
