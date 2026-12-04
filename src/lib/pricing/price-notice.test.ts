import { describe, expect, it } from "vitest";
import {
  PRICE_NOTICE_WINDOW_HOURS,
  composePriceNotice,
  isPriceNoticeFresh,
  priceNoticeExpiry,
} from "./price-notice";

const now = new Date("2026-12-04T10:00:00Z");

describe("composePriceNotice", () => {
  it("publishes nothing when no price moved", () => {
    expect(composePriceNotice([], now)).toBeNull();
    expect(
      composePriceNotice(
        [
          {
            market: "US",
            material: "cement-per-bag",
            currency: "USD",
            from: 0,
            to: 9,
          },
        ],
        now,
      ),
    ).toBeNull();
  });

  it("names the biggest moves and counts the rest", () => {
    const notice = composePriceNotice(
      [
        {
          market: "US",
          material: "cement-per-bag",
          currency: "USD",
          from: 8.13,
          to: 8.4,
        },
        {
          market: "GB",
          material: "sand-per-m3",
          currency: "GBP",
          from: 12.99,
          to: 15.5,
        },
        {
          market: "MX",
          material: "block-per-piece",
          currency: "MXN",
          from: 10,
          to: 10.2,
        },
        {
          market: "MX",
          material: "cement-per-bag",
          currency: "MXN",
          from: 130,
          to: 131,
        },
        {
          market: "US",
          material: "sand-per-m3",
          currency: "USD",
          from: 13.65,
          to: 13.7,
        },
        {
          market: "GB",
          material: "block-per-piece",
          currency: "GBP",
          from: 1.5,
          to: 1.55,
        },
      ],
      now,
    )!;
    expect(notice.count).toBe(6);
    expect(notice.markets).toEqual(["GB", "MX", "US"]);
    // GB sand moved 19.3%, the largest, so it leads.
    expect(notice.message).toContain(
      "GB sand-per-m3 12.99 GBP to 15.50 GBP (+19.3%)",
    );
    expect(notice.message).toContain("6 materials across 3 markets");
    expect(notice.message).toContain("4 December 2026");
    expect(notice.message).toContain("And 1 more in the price index.");
    expect(notice.biggestMovePct).toBeCloseTo(19.32, 1);
  });

  it("says material and market in the singular", () => {
    const notice = composePriceNotice(
      [
        {
          market: "US",
          material: "cement-per-bag",
          currency: "USD",
          from: 8.13,
          to: 8.4,
        },
      ],
      now,
    )!;
    expect(notice.message).toContain("1 material across 1 market (US).");
  });

  it("never writes a dash into the copy", () => {
    const notice = composePriceNotice(
      [
        {
          market: "US",
          material: "cement-per-bag",
          currency: "USD",
          from: 8.13,
          to: 8.4,
        },
      ],
      now,
    )!;
    expect(notice.message).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("the 48 hour window", () => {
  it("keeps a fresh notice and drops an old one", () => {
    expect(PRICE_NOTICE_WINDOW_HOURS).toBe(48);
    const published = new Date(now.getTime() - 47 * 3600_000).toISOString();
    expect(isPriceNoticeFresh(published, now)).toBe(true);
    const stale = new Date(now.getTime() - 49 * 3600_000).toISOString();
    expect(isPriceNoticeFresh(stale, now)).toBe(false);
  });

  it("treats a missing or unreadable timestamp as fresh", () => {
    expect(isPriceNoticeFresh(null, now)).toBe(true);
    expect(isPriceNoticeFresh("not a date", now)).toBe(true);
  });

  it("expires exactly 48 hours after publication", () => {
    expect(priceNoticeExpiry(now).toISOString()).toBe(
      "2026-12-06T10:00:00.000Z",
    );
  });
});
