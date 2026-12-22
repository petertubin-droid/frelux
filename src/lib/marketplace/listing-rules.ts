/**
 * The rules a marketplace listing has to satisfy before it is published.
 *
 * These live here, away from the form, so the product form, the job form and
 * the bid form can share one answer to "is this price real?" and so the rules
 * can be tested without rendering anything. Nothing here invents a price: it
 * only refuses the values that cannot be true.
 */

export interface PriceCheck {
  ok: boolean;
  /** The value to send, when the check passes. */
  value?: number;
  /** What to tell the seller, when it does not. */
  error?: string;
}

const MAX_PRICE = 1_000_000_000_000;

function parseAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Accept the separators a seller might type, but nothing that is not a
  // number: "12,500" and "12 500" are amounts, "12k" is not.
  const normalised = trimmed.replace(/[\s,]/g, "");
  if (!/^-?\d*\.?\d+$/.test(normalised)) return null;
  const value = Number(normalised);
  return Number.isFinite(value) ? value : null;
}

/**
 * A listing price: a real amount, above zero, within a sane ceiling.
 *
 * Zero and negatives are refused because a marketplace price is what a buyer
 * pays, and a seller who types "-500" has made a mistake rather than a bargain.
 */
export function checkListingPrice(
  raw: string,
  label = "price",
): PriceCheck {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `Please enter a ${label}` };
  }
  const value = parseAmount(trimmed);
  if (value === null) {
    return {
      ok: false,
      error: `That ${label} is not a number. Enter an amount, for example 12500.`,
    };
  }
  if (value <= 0) {
    return {
      ok: false,
      error: `The ${label} has to be more than zero.`,
    };
  }
  if (value > MAX_PRICE) {
    return {
      ok: false,
      error: `That ${label} looks too large. Check the amount and try again.`,
    };
  }
  return { ok: true, value };
}

/**
 * A "was" price is a claim about the past, so it can only sit above the price
 * being asked now. A compare-at below the price advertises a discount that does
 * not exist.
 */
export function checkCompareAtPrice(
  raw: string,
  price: number | undefined,
): PriceCheck {
  if (!raw.trim()) return { ok: true };
  const check = checkListingPrice(raw, "compare-at price");
  if (!check.ok) return check;
  if (price !== undefined && check.value! <= price) {
    return {
      ok: false,
      error:
        "The compare-at price has to be higher than the price you are asking.",
    };
  }
  return check;
}

/** A delivery fee may be zero (free delivery), but never negative. */
export function checkDeliveryFee(raw: string): PriceCheck {
  if (!raw.trim()) return { ok: true };
  const value = parseAmount(raw);
  if (value === null) {
    return {
      ok: false,
      error: "That delivery fee is not a number. Enter an amount, or leave it empty.",
    };
  }
  if (value < 0) {
    return { ok: false, error: "A delivery fee cannot be negative." };
  }
  return { ok: true, value };
}

/** A quantity is a whole number of one or more. */
export function checkQuantity(raw: string): PriceCheck {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: 1 };
  const value = parseAmount(trimmed);
  if (value === null || !Number.isInteger(value) || value < 1) {
    return { ok: false, error: "Quantity has to be a whole number, 1 or more." };
  }
  return { ok: true, value };
}

export interface SubmitLock {
  /** True for the first caller only, until it is released. */
  acquire: () => boolean;
  release: () => void;
  /** Whether a submit is in flight. */
  held: () => boolean;
}

/**
 * A lock for one form's submit.
 *
 * The disabled attribute on a button only lands after React re-renders, so a
 * fast double click can start two publishes before either render happens. This
 * closes synchronously at the moment of the first click, which is what stops a
 * seller posting the same product twice.
 */
export function createSubmitLock(): SubmitLock {
  let locked = false;
  return {
    acquire: () => {
      if (locked) return false;
      locked = true;
      return true;
    },
    release: () => {
      locked = false;
    },
    held: () => locked,
  };
}

export interface BudgetRangeCheck {
  ok: boolean;
  min?: number;
  max?: number;
  error?: string;
}

/**
 * A job's budget range. Both ends are optional (a client may not know yet),
 * but an end that is typed has to be a real amount, and the top of the range
 * cannot sit below the bottom: professionals bid against these numbers.
 */
export function checkBudgetRange(
  minRaw: string,
  maxRaw: string,
): BudgetRangeCheck {
  let min: number | undefined;
  let max: number | undefined;
  if (minRaw.trim()) {
    const c = checkListingPrice(minRaw, "minimum budget");
    if (!c.ok) return { ok: false, error: c.error };
    min = c.value;
  }
  if (maxRaw.trim()) {
    const c = checkListingPrice(maxRaw, "maximum budget");
    if (!c.ok) return { ok: false, error: c.error };
    max = c.value;
  }
  if (min !== undefined && max !== undefined && max < min) {
    return {
      ok: false,
      error:
        "The maximum budget is below the minimum. Swap them or correct one of the amounts.",
    };
  }
  return { ok: true, min, max };
}
