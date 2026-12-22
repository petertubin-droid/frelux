import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  checkBudgetRange,
  checkCompareAtPrice,
  checkDeliveryFee,
  checkListingPrice,
  checkQuantity,
  createSubmitLock,
} from "./listing-rules";

/**
 * The price and submit rules a seller's form applies before anything is stored.
 *
 * A marketplace that accepts "-500" as a price, or a "was" price below the price
 * being asked, is advertising something that does not exist. These are the
 * refusals that keep that out of the catalogue.
 */

describe("checkListingPrice", () => {
  it("accepts a real amount, with the separators sellers type", () => {
    expect(checkListingPrice("12500")).toEqual({ ok: true, value: 12500 });
    expect(checkListingPrice("12,500")).toEqual({ ok: true, value: 12500 });
    expect(checkListingPrice(" 12500 ")).toEqual({ ok: true, value: 12500 });
    expect(checkListingPrice("950.5")).toEqual({ ok: true, value: 950.5 });
  });

  it("refuses a negative price", () => {
    const result = checkListingPrice("-500");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/more than zero/i);
  });

  it("refuses zero, which is not an offer", () => {
    expect(checkListingPrice("0").ok).toBe(false);
  });

  it("refuses something that is not a number", () => {
    const result = checkListingPrice("12k");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/not a number/i);
  });

  it("asks for a price when the field is empty", () => {
    const result = checkListingPrice("   ");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/please enter a price/i);
  });

  it("refuses an amount beyond any real listing", () => {
    expect(checkListingPrice("99999999999999").ok).toBe(false);
  });
});

describe("checkCompareAtPrice", () => {
  it("allows an empty compare-at price", () => {
    expect(checkCompareAtPrice("", 1000)).toEqual({ ok: true });
  });

  it("accepts a compare-at price above the asking price", () => {
    expect(checkCompareAtPrice("1200", 1000)).toEqual({
      ok: true,
      value: 1200,
    });
  });

  it("refuses a compare-at price that does not represent a discount", () => {
    const result = checkCompareAtPrice("900", 1000);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/higher than the price/i);
  });
});

describe("checkDeliveryFee and checkQuantity", () => {
  it("allows free delivery but not a negative fee", () => {
    expect(checkDeliveryFee("0")).toEqual({ ok: true, value: 0 });
    expect(checkDeliveryFee("").ok).toBe(true);
    expect(checkDeliveryFee("-50").ok).toBe(false);
  });

  it("keeps quantities whole and positive", () => {
    expect(checkQuantity("")).toEqual({ ok: true, value: 1 });
    expect(checkQuantity("12")).toEqual({ ok: true, value: 12 });
    expect(checkQuantity("0").ok).toBe(false);
    expect(checkQuantity("2.5").ok).toBe(false);
  });
});

describe("createSubmitLock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets the first submit through and refuses the ones racing it", () => {
    const lock = createSubmitLock();
    expect(lock.acquire()).toBe(true);
    expect(lock.acquire()).toBe(false);
    expect(lock.acquire()).toBe(false);
    expect(lock.held()).toBe(true);
  });

  it("lets the seller try again once the first submit has finished", () => {
    const lock = createSubmitLock();
    expect(lock.acquire()).toBe(true);
    lock.release();
    expect(lock.held()).toBe(false);
    expect(lock.acquire()).toBe(true);
  });
});

describe("checkBudgetRange", () => {
  it("leaves an untyped range empty", () => {
    expect(checkBudgetRange("", "  ")).toEqual({
      ok: true,
      min: undefined,
      max: undefined,
    });
  });
  it("reads separators and allows one end only", () => {
    expect(checkBudgetRange("450,000", "")).toMatchObject({
      ok: true,
      min: 450000,
    });
    expect(checkBudgetRange("", "1 500")).toMatchObject({
      ok: true,
      max: 1500,
    });
  });
  it("accepts equal ends and refuses a top below the bottom", () => {
    expect(checkBudgetRange("5000", "5000")).toMatchObject({ ok: true });
    expect(checkBudgetRange("5000", "4999").ok).toBe(false);
  });
  it("refuses zero, negatives and non-numbers with the end named", () => {
    expect(checkBudgetRange("0", "").error).toMatch(/minimum budget/);
    expect(checkBudgetRange("", "-1").error).toMatch(/maximum budget/);
    expect(checkBudgetRange("50k", "").error).toMatch(/not a number/);
  });
});
