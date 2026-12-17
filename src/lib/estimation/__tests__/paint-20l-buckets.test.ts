import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONTAINER_SIZES_LITERS,
  PAINT_BUCKET_LITRES,
  paintBucketsFor20L,
  recommendContainerCombination,
  recommendPracticalContainers,
} from "@/lib/calc";
import {
  getPackSizeLitres,
  priceFor20LBucket,
  roundUpToBuckets,
} from "@/lib/estimation/paint-engine";
import { paintBuckets } from "@/lib/convert/units";

const litresOf = (r: { size: number; count: number }[]) =>
  r.reduce((s, c) => s + c.size * c.count, 0);

describe("FRELUX paint purchase rule: 20 L buckets only", () => {
  it("quotes 44 L as 3 × 20 L = 60 L with 16 L excess", () => {
    const rec = recommendPracticalContainers(44, [1, 4, 5, 10, 20]);
    expect(rec).toEqual([{ size: 20, count: 3 }]);
    expect(litresOf(rec)).toBe(60);
    expect(litresOf(rec) - 44).toBe(16);
  });

  it.each([
    [0, 0],
    [0.5, 1],
    [19, 1],
    [20, 1],
    [20.01, 2],
    [40, 2],
    [41, 3],
    [60, 3],
    [61, 4],
    [203.74, 11],
  ])("%s L → %s × 20 L", (litres, buckets) => {
    expect(paintBucketsFor20L(litres)).toBe(buckets);
    const rec = recommendPracticalContainers(litres, [4, 1]);
    expect(rec.every((c) => c.size === 20)).toBe(true);
    expect(rec.reduce((s, c) => s + c.count, 0)).toBe(buckets);
    expect(recommendContainerCombination(litres, [5, 10])).toEqual(rec);
  });

  it("never returns a small tin even when only small sizes are configured", () => {
    for (const l of [1, 3.9, 4, 7, 23, 44, 99]) {
      const rec = recommendPracticalContainers(l, [1, 4, 5]);
      expect(rec.map((c) => c.size)).toEqual([20]);
      expect(litresOf(rec)).toBeGreaterThanOrEqual(l);
    }
  });

  it("defaults are 20 L only and the engine pack is always 20 L", () => {
    expect(PAINT_BUCKET_LITRES).toBe(20);
    expect(DEFAULT_CONTAINER_SIZES_LITERS).toEqual([20]);
    expect(
      getPackSizeLitres({ standard_pack_size: 4 } as never, null, "GB"),
    ).toBe(20);
    expect(roundUpToBuckets(44, getPackSizeLitres(null, null))).toBe(3);
  });

  it("scales a per-tin price to a 20 L bucket price per litre", () => {
    expect(priceFor20LBucket(5000, 4)).toBe(25000);
    expect(priceFor20LBucket(60000, 20)).toBe(60000);
    expect(priceFor20LBucket(0, 4)).toBe(0);
  });

  it("unit converter defaults to 20 L buckets only", () => {
    const plan = paintBuckets(44);
    expect(plan?.totalLitres).toBe(60);
    expect(plan?.leftoverLitres).toBe(16);
    expect(plan?.best.every((b) => b.sizeLitres === 20)).toBe(true);
  });
});
