import { describe, expect, it } from "vitest";
import {
  buildDrywallSkuLines,
  drywallSkuNote,
  drywallSkuProfile,
  summariseDrywallSku,
} from "@/lib/estimation/drywall-sku";
import { calculateDrywallTakeoff } from "@/lib/estimation/drywall-standalone-engine";

function takeoff(marketCode: string, ceilingAreaM2 = 0) {
  return calculateDrywallTakeoff({
    marketCode,
    wallLengthM: 6,
    wallHeightM: 2.7,
    wallCount: 2,
    ceilingAreaM2,
  });
}

describe("drywall SKU mapping", () => {
  it("asks the market's own pack, not a converted one", () => {
    expect(drywallSkuProfile("US").board.unitLabel).toBe("4 ft x 8 ft sheet");
    expect(drywallSkuProfile("US").compound.unitLabel).toBe("4.5 gal pail");
    expect(drywallSkuProfile("GB").board.unitLabel).toBe(
      "2400 x 1200 mm board",
    );
    expect(drywallSkuProfile("GB").compound.unitLabel).toBe("20 kg bag");
    expect(drywallSkuProfile("CN").compound.unitLabel).toBe("20 kg bag");
    expect(drywallSkuProfile("US").stud.unitLabel).toContain("ft");
    expect(drywallSkuProfile("AE").stud.unitLabel).toContain("mm");
  });

  it("maps one takeoff onto the same seven trades in every market", () => {
    for (const market of ["US", "GB", "CA", "MX", "AE", "CN", "NG"]) {
      const lines = buildDrywallSkuLines(takeoff(market, 12), market);
      expect(lines.map((l) => l.key)).toEqual([
        "board",
        "stud",
        "track",
        "channel",
        "screw",
        "compound",
        "tape",
      ]);
      // Packs are whole numbers of the local pack, never a fraction.
      for (const l of lines) expect(Number.isInteger(l.packs)).toBe(true);
    }
  });

  it("leaves a missing price null and names it pending, never zero", () => {
    const lines = buildDrywallSkuLines(takeoff("US"), "US", () => null);
    for (const l of lines) {
      expect(l.price).toBeNull();
      expect(l.lineTotal).toBeNull();
      expect(l.status).toBe("pending");
    }
    const summary = summariseDrywallSku(lines);
    expect(summary.pricedTotal).toBeNull();
    expect(summary.pending).toHaveLength(lines.length);
    expect(drywallSkuNote(summary)).toContain("No line is priced yet");
  });

  it("totals only the lines that carry a price and says what it excludes", () => {
    const lookup = (role: string) =>
      role === "gypsum-board"
        ? { price: 12.5, currency: "USD" }
        : role === "drywall-screw"
          ? { price: 9, currency: "USD" }
          : null;
    const lines = buildDrywallSkuLines(takeoff("US"), "US", lookup);
    const summary = summariseDrywallSku(lines);

    const board = lines.find((l) => l.key === "board")!;
    const screws = lines.find((l) => l.key === "screw")!;
    expect(summary.pricedTotal).toBe(
      Number(((board.lineTotal ?? 0) + (screws.lineTotal ?? 0)).toFixed(2)),
    );
    expect(summary.currency).toBe("USD");
    expect(summary.pending.map((l) => l.key)).toEqual([
      "stud",
      "track",
      "compound",
      "tape",
    ]);
    const note = drywallSkuNote(summary);
    expect(note).toContain("only the priced lines");
    expect(note).toContain("4 rates pending");
  });

  it("treats a zero or negative price as unpriced, not as free material", () => {
    const lines = buildDrywallSkuLines(takeoff("GB"), "GB", () => ({
      price: 0,
      currency: "GBP",
    }));
    expect(lines.every((l) => l.status === "pending")).toBe(true);
    expect(summariseDrywallSku(lines).pricedTotal).toBeNull();
  });

  it("adds the ceiling channel line only when a ceiling is measured", () => {
    const walls = buildDrywallSkuLines(takeoff("US", 0), "US");
    expect(walls.some((l) => l.key === "channel")).toBe(false);

    const withCeiling = buildDrywallSkuLines(takeoff("US", 24), "US");
    const channel = withCeiling.find((l) => l.key === "channel")!;
    expect(channel.packs).toBeGreaterThan(0);
    // 24 m2 at 400 mm centres with 10% waste is 66 m of channel.
    expect(channel.baseQuantity).toBeCloseTo(66, 1);
  });

  it("carries no em dash in anything it writes", () => {
    const lines = buildDrywallSkuLines(takeoff("US", 12), "US", () => null);
    const text = [drywallSkuNote(summariseDrywallSku(lines))]
      .concat(lines.map((l) => l.label))
      .join(" ");
    expect(text).not.toContain("\u2014");
    expect(text).not.toContain("\u2013");
  });
});
