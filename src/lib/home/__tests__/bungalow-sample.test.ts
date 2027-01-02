import { describe, expect, it } from "vitest";

import {
  buildFullBuildingSample,
  buildHomeSamples,
} from "@/lib/home/bungalow-sample";
import { findBuildingPreset } from "@/lib/measurement/building-presets";
import {
  createAppliedBuildingFromPreset,
  physicalWallRunM,
} from "@/lib/measurement/building-schedule";
import { masonryTakeoffFromSchedule } from "@/lib/estimation/building-schedule-takeoff";
import { calculateGermanFloor } from "@/lib/estimation/german-floor";
import {
  BUNDLED_BOOK_VERSION,
  getBundledPrice,
} from "@/lib/international/bundled-price-books";

/**
 * The homepage samples are claims about what the site's engines produce, so
 * every assertion here checks the sample against the engine rather than
 * against a number copied into the test. If an engine changes, the sample
 * changes with it and this suite still passes; if the sample drifts from the
 * engine, it fails.
 */

const sample = buildHomeSamples();

describe("homepage sample: the building", () => {
  it("measures the catalogue's 2 bedroom bungalow, not a number typed here", () => {
    const preset = findBuildingPreset("NG", "wa-2br-bungalow");
    expect(preset).toBeTruthy();
    const totals = createAppliedBuildingFromPreset(preset!).totals;
    expect(sample.building.label).toBe(preset!.label);
    expect(sample.building.rooms).toBe(totals.roomCount);
    expect(sample.building.wallAreaM2).toBeCloseTo(totals.netWallAreaM2, 2);
    expect(sample.building.floorAreaM2).toBeCloseTo(totals.floorAreaM2, 2);
  });

  it("is a house with real proportions, not a placeholder box", () => {
    expect(sample.building.rooms).toBeGreaterThanOrEqual(6);
    expect(sample.building.wallAreaM2).toBeGreaterThan(100);
    expect(sample.building.floorAreaM2).toBeGreaterThan(40);
    // Wall area above floor area: an 8 room bungalow has internal partitions.
    expect(sample.building.wallAreaM2).toBeGreaterThan(
      sample.building.floorAreaM2,
    );
  });
});

describe("homepage sample: blockwork matches the masonry engine", () => {
  it("reproduces the figures the masonry calculator gives for the same house", () => {
    // The calculator measures a building from its schedule, per height run,
    // with its openings deducted. The sample has to be measured by the same
    // function, or the home page and the calculator report two different block
    // counts for one house.
    const preset = findBuildingPreset("NG", "wa-2br-bungalow");
    expect(preset).toBeTruthy();
    const applied = createAppliedBuildingFromPreset(preset!);
    // Both surfaces lay each partition once, from the template's built run.
    const calculator = masonryTakeoffFromSchedule(
      applied.schedule,
      { marketCode: "NG", wastePercent: 5 },
      { physicalWallRunM: physicalWallRunM(applied) },
    ).result;

    expect(sample.blockwork.blocks).toBe(calculator.unitsRequiredGross);
    expect(sample.blockwork.blocksPerM2).toBeCloseTo(calculator.unitsPerM2, 2);
    expect(sample.blockwork.cementBags).toBe(calculator.cementBagsRequired);
    expect(sample.blockwork.sandM3).toBeCloseTo(calculator.sandVolumeM3, 2);
  });

  it("costs the quantities at the bundled book's NG rates", () => {
    // The rates are read from the price book, never typed here, so a price
    // change (cement is now 13,000 a 50 kg bag) moves the sample and the test
    // together instead of leaving a stale figure on the homepage.
    const rate = (slug: string) => {
      const price = getBundledPrice(slug, "NG");
      expect(price, `NG price for ${slug}`).toBeTruthy();
      return price!.p;
    };
    const expected =
      sample.blockwork.blocks * rate("block-per-piece") +
      sample.blockwork.cementBags * rate("cement-per-bag") +
      sample.blockwork.sandM3 * rate("sand-per-m3");
    expect(sample.blockwork.cost).toBeCloseTo(expected, 0);
  });

  it("prices cement at the current Nigerian rate of 13,000 a bag", () => {
    expect(getBundledPrice("cement-per-bag", "NG")?.p).toBe(13000);
    const cementLine = sample.walls.lines.find((line) =>
      /cement/i.test(line.label),
    );
    expect(cementLine?.rate).toBe(13000);
  });
});

describe("homepage sample: floor slab matches the slab engine", () => {
  it("reproduces the engine's layers and materials", () => {
    const side = Math.sqrt(sample.building.floorAreaM2);
    const engine = calculateGermanFloor({
      market: "NG",
      lengthM: side,
      widthM: side,
      slabMm: 100,
      hardcoreMm: 150,
      blindingMm: 50,
      mixKey: "1:2:4",
    } as never);
    expect(engine.result).toBeTruthy();
    expect(sample.floor.slabM3).toBeCloseTo(
      engine.result!.layers.slab.cubicMetres,
      2,
    );
    expect(sample.floor.cementBags).toBe(engine.result!.cement.bags);
    expect(sample.floor.graniteM3).toBeCloseTo(
      engine.result!.aggregate.cubicMetres,
      2,
    );
  });
});

describe("homepage sample: three tiers are three specifications", () => {
  it("prices economy below standard below luxury", () => {
    const [economy, standard, luxury] = sample.tiers;
    expect(economy.key).toBe("economy");
    expect(standard.key).toBe("standard");
    expect(luxury.key).toBe("luxury");
    expect(economy.total).toBeLessThan(standard.total);
    expect(standard.total).toBeLessThan(luxury.total);
  });

  it("keeps the structure identical, because a finish does not change a wall", () => {
    const structures = sample.tiers.map(
      (tier) => tier.packages.find((pkg) => pkg.key === "structure")!.total,
    );
    expect(new Set(structures).size).toBe(1);
  });

  it("makes the ceiling the difference the tiers buy", () => {
    const ceilings = sample.tiers.map(
      (tier) => tier.packages.find((pkg) => pkg.key === "ceiling")!.total,
    );
    expect(ceilings[0]).toBeLessThan(ceilings[1]);
    expect(ceilings[1]).toBeLessThan(ceilings[2]);
  });

  it("gives every line a quantity, a unit and either a rate or a reason", () => {
    for (const tier of sample.tiers) {
      expect(tier.packages.length).toBe(3);
      for (const pkg of tier.packages) {
        expect(pkg.lines.length).toBeGreaterThan(0);
        for (const line of pkg.lines) {
          expect(line.label.length).toBeGreaterThan(2);
          expect(line.unit.length).toBeGreaterThan(0);
          expect(Number.isFinite(line.quantity)).toBe(true);
          expect(line.quantity).toBeGreaterThan(0);
          if (line.rate === null) {
            expect(line.source).toMatch(/no .* price/i);
          } else {
            expect(line.rate).toBeGreaterThan(0);
            expect(line.cost).toBeCloseTo(line.quantity * line.rate, 1);
          }
        }
        const summed = pkg.lines.reduce(
          (total, line) => total + (line.cost ?? 0),
          0,
        );
        expect(pkg.total).toBeCloseTo(summed, 1);
      }
    }
  });

  it("adds up to the tier total, with no NaN anywhere", () => {
    for (const tier of sample.tiers) {
      const summed = tier.packages.reduce((t, pkg) => t + pkg.total, 0);
      expect(tier.total).toBeCloseTo(summed, 1);
      expect(Number.isFinite(tier.total)).toBe(true);
    }
  });
});

describe("homepage sample: paint and provenance", () => {
  it("counts paint from the wall area at two coats and whole pails", () => {
    // 255.57 m2 at 10 m2/L and two coats is 51.1 L, bought in 20 L pails.
    expect(sample.paint.litres).toBeCloseTo(
      (sample.building.wallAreaM2 * 2) / 10,
      1,
    );
    expect(sample.paint.pails).toBe(Math.ceil(sample.paint.litres / 20));
  });

  it("says which price book and market the money came from", () => {
    expect(sample.market).toBe("NG");
    expect(sample.currency).toBe("NGN");
    // The sample names the book it was priced from, whichever sync that is.
    expect(sample.priceBookVersion).toBe(BUNDLED_BOOK_VERSION);
    expect(sample.priceBookVersion.length).toBeGreaterThan(0);
  });
});

describe("homepage sample: the full building, ground floor to roof", () => {
  const full = buildFullBuildingSample();

  it("runs the Build-to-Roof engine over the measured envelope", () => {
    expect(full.building.lengthM).toBeGreaterThan(6);
    expect(full.building.widthM).toBeGreaterThan(5);
    expect(full.structure.stages.map((s) => s.label)).toEqual(
      expect.arrayContaining([
        "Site & Foundation",
        "Ground Floor",
        "Wall Construction",
        "Roofing",
      ]),
    );
    expect(full.structure.grandTotal).toBeGreaterThan(1_000_000);
  });

  it("adds plastering, ceiling and paint on top of the structure", () => {
    for (const tier of full.tiers) {
      const keys = tier.stages.map((stage) => stage.key);
      expect(keys).toEqual(
        expect.arrayContaining(["plastering", "ceiling", "walls"]),
      );
      expect(tier.pricedTotal).toBeGreaterThan(full.structure.grandTotal);
    }
  });

  it("uses the requested FRELUX paint prices while labeling coverage assumptions", () => {
    const economy = full.tiers.find((tier) => tier.key === "economy")!;
    const standard = full.tiers.find((tier) => tier.key === "standard")!;
    const luxury = full.tiers.find((tier) => tier.key === "luxury")!;
    const paint = (tier: typeof economy) =>
      tier.stages.find((stage) => stage.key === "walls")!;

    const economyPaint = paint(economy);
    const economyTopcoat = economyPaint.lines.find((line) =>
      line.label.includes("Septem"),
    )!;
    expect(economyTopcoat.basis).toContain("at 2 coats");
    expect(economyTopcoat.basis).toContain("coverage 6 m²/L");
    expect(economyTopcoat.quantity).toBe(5);
    expect(economyTopcoat.rate).toBe(20500);
    expect(economyTopcoat.cost).toBe(102500);
    expect(economyTopcoat.source).toContain("Septem Paints");
    expect(
      economyPaint.lines.find((line) => line.label.includes("primer"))?.rate,
    ).toBe(42300);
    expect(economyPaint.total).toBe(187100);

    const standardPaint = paint(standard);
    expect(
      standardPaint.lines.find((line) => line.label.includes("primer"))?.rate,
    ).toBe(42300);
    expect(
      standardPaint.lines.find((line) => line.label.includes("FRELUX Matt"))
        ?.rate,
    ).toBe(50000);
    expect(
      standardPaint.lines.find((line) => line.label.includes("FRELUX Matt"))
        ?.source,
    ).toContain("FRELUX");
    expect(standardPaint.total).toBe(234600);
    expect(
      standardPaint.lines.find((line) => line.label.includes("FRELUX Matt"))
        ?.source,
    ).toContain("not independently verified");

    const luxuryPaint = paint(luxury);
    expect(
      luxuryPaint.lines.find((line) => line.label.includes("primer"))?.rate,
    ).toBe(42300);
    expect(
      luxuryPaint.lines.find((line) => line.label.includes("FRELUX Satin"))
        ?.rate,
    ).toBe(100000);
    expect(luxuryPaint.total).toBe(384600);
    expect(
      luxuryPaint.lines.find((line) => line.label.includes("FRELUX Satin"))
        ?.source,
    ).toContain("not independently verified");
  });

  it("keeps the tiers in order and the structure identical", () => {
    const totals = full.tiers.map((tier) => tier.pricedTotal);
    expect(totals[0]).toBeLessThan(totals[1]);
    expect(totals[1]).toBeLessThan(totals[2]);
    const structures = full.tiers.map(
      (tier) =>
        tier.stages.find((stage) => stage.key === "btr-site_and_foundation")
          ?.total ?? tier.stages[0].total,
    );
    expect(new Set(structures).size).toBe(1);
  });

  it("prices the openings and leaves only the real gaps out of the total", () => {
    expect(full.openings.doors).toBeGreaterThan(0);
    expect(full.openings.windows).toBeGreaterThan(0);
    for (const tier of full.tiers) {
      const openings = tier.stages.find((stage) => stage.key === "openings")!;
      expect(openings.priced).toBe(true);
      expect(openings.total).toBeGreaterThan(0);
      // Doors, windows, tiles, plumbing and electrical all price from the
      // dated rate books. The one thing still out is the engineer-designed
      // frame, which needs a project schedule rather than a market rate.
      expect(tier.unpriced.length).toBe(1);
    }
  });

  it("does not invent structural-frame quantities or prices without a design schedule", () => {
    const exclusions = full.tiers[0].unpriced
      .map((item) => item.label)
      .join(" ");
    expect(exclusions).toContain("Reinforced-concrete frame and reinforcement");
  });

  it("reconciles the stage totals with the engine's grand total", () => {
    const stageSum = full.tiers[0].stages
      .filter((stage) => stage.key.startsWith("btr-"))
      .reduce((total, stage) => total + (stage.total ?? 0), 0);
    expect(stageSum).toBeCloseTo(full.structure.grandTotal, 0);
  });
});

/**
 * The whole-building sample must be complete enough to check against a
 * merchant's delivery note: every trade the homepage claims, measured from the
 * building's own rooms and priced from the book, with nothing silently zero.
 */
describe("homepage sample: whole-building completeness", () => {
  const full = buildFullBuildingSample();
  const tier = full.tiers.find((entry) => entry.key === "standard")!;
  const stage = (key: string) => tier.stages.find((entry) => entry.key === key);

  it("totals the materials a buyer actually orders", () => {
    expect(tier.totals.cementBags).toBeGreaterThan(100);
    expect(tier.totals.sandM3).toBeGreaterThan(10);
    expect(tier.totals.graniteM3).toBeGreaterThan(5);
    expect(tier.totals.blocks).toBeGreaterThan(2000);
    expect(tier.totals.roofingSheets).toBeGreaterThan(10);
    expect(tier.totals.tileBoxes).toBeGreaterThan(20);
    expect(tier.totals.materialsCost).toBeGreaterThan(0);
    expect(tier.totals.labourCost).toBeGreaterThan(0);
  });

  it("counts blocks once, not once per labour line", () => {
    // Foundation blockwork plus wall blockwork. The labour lines carry the same
    // "blocks" unit, and adding them would inflate the count by ~95%.
    const blockLines = tier.stages
      .flatMap((entry) => entry.lines)
      .filter((line) => /^blocks/i.test(line.label));
    const expected = blockLines.reduce(
      (total, line) => total + line.quantity,
      0,
    );
    expect(tier.totals.blocks).toBeCloseTo(expected, 2);
    // A ceiling, not a target: it catches a count that has been doubled. The
    // sample now carries three wet rooms (two ensuites and a visitors' toilet),
    // which is 4,047 blocks of wall.
    expect(tier.totals.blocks).toBeLessThan(4300);
  });

  it("casts a lintel over every counted opening", () => {
    const lintel = stage("lintels");
    expect(lintel).toBeTruthy();
    expect(lintel!.priced).toBe(true);
    const length = lintel!.lines.find(
      (line) => line.label === "Lintel length",
    )!;
    // 0.9 m door and 1.2 m window, plus a 150 mm bearing each side.
    expect(length.quantity).toBeCloseTo(
      full.openings.doors * 1.2 + full.openings.windows * 1.5,
      3,
    );
    for (const trade of [/cement/i, /sand/i, /granite/i]) {
      const line = lintel!.lines.find((entry) => trade.test(entry.label))!;
      expect(line.cost).toBeGreaterThan(0);
    }
  });

  it("measures tiling room by room and prices the laying labour", () => {
    const tiling = stage("tiling")!;
    const schedule = tiling.lines.find(
      (line) => line.label === "Room schedule measured for tiling",
    )!;
    expect(schedule.quantity).toBeGreaterThan(5);
    expect(schedule.basis).toMatch(/x .* m/);
    const labour = tiling.lines.find((line) => line.label === "Tiling labour")!;
    expect(labour.rate).toBeGreaterThan(0);
    expect(labour.cost).toBeGreaterThan(0);
    expect(tiling.lines.some((line) => line.quantity === 0)).toBe(false);
  });

  it("shows cement, sand and blocks inside the structure, not a package line", () => {
    const wall =
      stage("btr-walls") ??
      tier.stages.find((entry) => /wall/i.test(entry.label))!;
    expect(wall.lines.some((line) => /cement/i.test(line.label))).toBe(true);
    expect(wall.lines.some((line) => /sand/i.test(line.label))).toBe(true);
    expect(wall.lines.some((line) => /blocks/i.test(line.label))).toBe(true);
    expect(wall.lines.some((line) => line.unit === "package")).toBe(false);
  });

  it("prices the doors and windows, with the frame counted once", () => {
    const openings = stage("openings")!;
    expect(openings.priced).toBe(true);
    // Standard: one steel security entrance door, flush doors for the rest.
    const entrance = openings.lines.find((line) =>
      /steel security/i.test(line.label),
    )!;
    expect(entrance.quantity).toBe(1);
    expect(entrance.rate).toBe(490000);
    const doors = openings.lines.find((line) =>
      /flush doors/i.test(line.label),
    )!;
    expect(doors.quantity).toBe(full.openings.doors - 1);
    expect(doors.rate).toBe(140000);
    expect(doors.cost).toBe((full.openings.doors - 1) * 140000);
    const windows = openings.lines.find((line) =>
      /casement windows/i.test(line.label),
    )!;
    expect(windows.rate).toBe(95000);
    expect(windows.quantity).toBeCloseTo(full.openings.windows * 1.44, 2);
  });

  it("prices the standard tier's porcelain from the rate book, converted to the box", () => {
    const tiling = stage("tiling")!;
    const tiles = tiling.lines.find((line) => /porcelain/i.test(line.label))!;
    // 12,000 per m² x 1.44 m² per box of four 600 x 600 tiles.
    expect(tiles.rate).toBeCloseTo(12000 * 1.44, 2);
    expect(tiles.cost).toBeGreaterThan(0);
  });

  it("renders no empty stage and no doubled labour label", () => {
    expect(tier.stages.every((entry) => entry.lines.length > 0)).toBe(true);
    const labels = tier.stages.flatMap((entry) =>
      entry.lines.map((line) => line.label),
    );
    expect(labels.some((label) => /labour labour/i.test(label))).toBe(false);
  });
});

describe("homepage sample: ceiling from the room schedule", () => {
  it("sizes the ceiling per room and prices the installer", () => {
    const home = buildHomeSamples();
    const standard = home.tiers.find((entry) => entry.key === "standard")!;
    const ceiling = standard.packages.find((entry) => entry.key === "ceiling")!;
    // Nigeria builds POP ceilings: the material a buyer counts is the bag of
    // POP cement, not a gypsum board. The old assertion asked for boards and
    // only passed because the sample was shipping a drywall ceiling to Lagos.
    const cement = ceiling.lines.find((line) =>
      /^pop cement$/i.test(line.label),
    )!;
    expect(cement).toBeTruthy();
    expect(cement.quantity).toBeGreaterThan(1);
    expect(ceiling.lines.some((line) => /labour/i.test(line.label))).toBe(true);
    expect(ceiling.lines.every((line) => line.quantity > 0)).toBe(true);
  });
});

describe("the sample in a visitor's own market", () => {
  it("uses the market's own two bedroom type and currency", () => {
    const us = buildHomeSamples("US");
    expect(us.currency).toBe("USD");
    expect(us.building.presetId).toMatch(/2br/);
    expect(us.building.presetId).not.toBe("wa-2br-bungalow");

    const ng = buildHomeSamples("NG");
    expect(ng.currency).toBe("NGN");
    expect(ng.building.presetId).toBe("wa-2br-bungalow");
  });

  it("prices from the market's recorded rates when they are supplied", () => {
    const rate = {
      p: 12.5,
      c: "USD",
      v: "2026-12-01",
      s: "US verified market price",
    };
    const resolver = () => rate;
    const withRates = buildHomeSamples("US", resolver);
    const without = buildHomeSamples("US");
    expect(withRates.tiers[0].total).toBeGreaterThan(0);
    expect(withRates.tiers[0].total).toBeGreaterThan(without.tiers[0].total);
    expect(withRates.currency).toBe("USD");
  });

  it("never mixes one market's rates into another's sample", () => {
    const naira = { p: 9000, c: "NGN", v: "2026-12-01", s: "NG recorded" };
    const priced = buildHomeSamples("NG", () => naira);
    const after = buildHomeSamples("US");
    expect(priced.tiers[0].total).toBeGreaterThan(0);
    // The US build runs after a priced NG build and must not inherit its rates.
    // Since the US wall is priced from its own recorded figures, isolation is
    // checked on the rates themselves rather than on the total being zero.
    const usLines = after.tiers.flatMap((tier) =>
      tier.packages.flatMap((pkg) => pkg.lines),
    );
    expect(usLines.some((line) => line.source.includes("NG recorded"))).toBe(
      false,
    );
    expect(usLines.every((line) => line.rate !== 9000)).toBe(true);
    expect(after.tiers[0].total).toBeLessThan(priced.tiers[0].total);
  });
});

describe("homepage sample: tiers buy different products", () => {
  const full = buildFullBuildingSample();
  const tierOf = (key: string) =>
    full.tiers.find((entry) => entry.key === key)!;
  const line = (tierKey: string, stageKey: string, pattern: RegExp) =>
    tierOf(tierKey)
      .stages.find((entry) => entry.key === stageKey)!
      .lines.find((entry) => pattern.test(entry.label));

  it("grades the floor tile, doors and windows by tier", () => {
    expect(line("economy", "tiling", /floor tiles/i)!.rate).toBeCloseTo(
      8500 * 1.44,
      2,
    );
    expect(line("luxury", "tiling", /floor tiles/i)!.rate).toBeCloseTo(
      22500 * 1.44,
      2,
    );
    expect(line("economy", "openings", /sliding windows/i)!.rate).toBe(80000);
    expect(line("luxury", "openings", /uPVC/i)!.rate).toBe(150000);
    expect(line("luxury", "openings", /hardwood panel/i)!.rate).toBe(260000);
    expect(line("economy", "openings", /steel security/i)).toBeUndefined();
  });

  it("spreads economy to luxury by well over the old 5%", () => {
    const economy = tierOf("economy").pricedTotal;
    const standard = tierOf("standard").pricedTotal;
    const luxury = tierOf("luxury").pricedTotal;
    expect(standard).toBeGreaterThan(economy);
    expect(luxury).toBeGreaterThan(standard);
    expect(luxury / economy).toBeGreaterThan(1.15);
  });

  it("never prices another market from the Nigerian grades", () => {
    // A market without its own verified book refuses to price the house
    // rather than falling back to the naira grades.
    expect(() => buildFullBuildingSample("GB")).toThrow(
      /No verified price book for GB/,
    );
  });
});

describe("homepage sample: a duplex is two storeys", () => {
  const duplex = buildFullBuildingSample(
    "NG",
    null,
    findBuildingPreset("NG", "wa-3br-duplex")!,
  );
  const bungalow = buildFullBuildingSample(
    "NG",
    null,
    findBuildingPreset("NG", "wa-3br-bungalow")!,
  );

  it("is costed over two storeys on half the footprint", () => {
    expect(duplex.building.storeys).toBe(2);
    expect(bungalow.building.storeys).toBe(1);
  });

  it("builds more wall than the bungalow over a smaller footprint", () => {
    const walls = (sample: typeof duplex) =>
      sample.structure.stages.find((entry) => /wall/i.test(entry.label))!.total;
    expect(walls(duplex)).toBeGreaterThan(walls(bungalow));
  });

  it("prices the upper slab and stair instead of leaving them out", () => {
    const stage = duplex.tiers[0].stages.find(
      (entry) => entry.key === "btr-suspended_floors",
    )!;
    expect(stage).toBeDefined();
    expect(stage.total).toBeGreaterThan(0);
    expect(stage.note).toMatch(/structural engineer/i);
    expect(
      duplex.tiers[0].unpriced.some((item) => /suspended/i.test(item.label)),
    ).toBe(false);
    expect(
      bungalow.tiers[0].stages.some(
        (entry) => entry.key === "btr-suspended_floors",
      ),
    ).toBe(false);
  });

  it("costs more than the bungalow with the same bedrooms", () => {
    for (const key of ["economy", "standard", "luxury"]) {
      const d = duplex.tiers.find((entry) => entry.key === key)!.pricedTotal;
      const b = bungalow.tiers.find((entry) => entry.key === key)!.pricedTotal;
      expect(d).toBeGreaterThan(b);
    }
  });
});

describe("the three homepage samples describe one house", () => {
  const home = buildHomeSamples("NG", null);
  const full = buildFullBuildingSample("NG", null);
  const standard = full.tiers.find((entry) => entry.key === "standard")!;
  const stage = (pattern: RegExp) =>
    standard.stages.find((entry) => pattern.test(entry.label))!;

  it("measures the same building in all three", () => {
    // Sample 2's wall area and sample 3's ceiling area are the full sample's
    // own measurements, not a second takeoff.
    expect(home.building.wallAreaM2).toBeCloseTo(full.building.wallAreaM2, 2);
    expect(home.building.floorAreaM2).toBeCloseTo(full.building.floorAreaM2, 2);
    expect(home.ceiling.areaM2).toBeCloseTo(full.building.floorAreaM2, 2);
  });

  it("counts the same blocks in sample 2 and in the full building", () => {
    const wallBlocks = stage(/wall/i)
      .lines.filter((line) => /^blocks/i.test(line.label))
      .reduce((total, line) => total + line.quantity, 0);
    expect(wallBlocks).toBeCloseTo(home.blockwork.blocks, 2);
  });

  it("carries the same ceiling in sample 3 and in the full building", () => {
    expect(stage(/ceiling/i).total).toBeCloseTo(home.ceiling.cost, 2);
    const boards = stage(/ceiling/i)
      .lines.filter((line) => /board/i.test(line.label))
      .reduce((total, line) => total + line.quantity, 0);
    expect(boards).toBeCloseTo(home.ceiling.boards, 2);
  });

  it("reports the engine's contingency instead of zero", () => {
    expect(full.structure.contingency).toBeGreaterThan(0);
  });
});

describe("the sample reads the way a buyer orders", () => {
  const full = buildFullBuildingSample("NG", null);

  it("counts cement in whole bags", () => {
    // 266.022 bags beside 3,825 blocks and 28 sheets read as a mistake. A buyer
    // orders whole bags, so the total is rounded up.
    for (const tier of full.tiers) {
      expect(Number.isInteger(tier.totals.cementBags)).toBe(true);
      expect(tier.totals.cementBags).toBeGreaterThan(0);
    }
  });

  it("names the overhead line in the reader's terms", () => {
    const overhead = full.tiers[0].stages.find(
      (stage) => stage.key === "btr-overhead",
    );
    const labels = overhead!.lines.map((line) => line.label);
    expect(
      labels.some((label) => /^site labour, supervision/i.test(label)),
    ).toBe(true);
    expect(labels.some((label) => /^role labour/i.test(label))).toBe(false);
  });
});

describe("the ceiling is the market's own method", () => {
  it("gives Nigeria a POP ceiling, never a gypsum drywall one", () => {
    const home = buildHomeSamples("NG", null);
    expect(home.ceiling.system).toBe("pop");
    expect(home.ceiling.headline.label).toBe("POP cement");
    expect(home.ceiling.headline.quantity).toBeGreaterThan(1);
    expect(home.ceiling.headline.unit).toBe("bags");
    for (const tier of home.tiers) {
      const ceiling = tier.packages.find((entry) => entry.key === "ceiling")!;
      const labels = ceiling.lines.map((line) => line.label);
      // Drywall screws are legitimate on a POP frame; a drywall board is not.
      expect(
        labels.some((label) =>
          /gypsum board|plasterboard|sheetrock|drywall panel/i.test(label),
        ),
      ).toBe(false);
    }
    // The economy tier is PVC panelling, which is a Nigerian ceiling too.
    const economy = home.tiers[0].packages.find(
      (entry) => entry.key === "ceiling",
    )!;
    expect(economy.lines.some((line) => /pvc/i.test(line.label))).toBe(true);
  });

  it("keeps the drywall method where the market prices it", () => {
    const us = buildHomeSamples("US", null);
    expect(us.ceiling.system).toBe("gypsum");
    for (const tier of us.tiers) {
      const ceiling = tier.packages.find((entry) => entry.key === "ceiling")!;
      expect(
        ceiling.lines.some((line) => /^pop cement$/i.test(line.label)),
      ).toBe(false);
    }
  });
});

describe("homepage sample: the United States wall", () => {
  // The three rates recorded from live Home Depot pages on 2026-12-03.
  const usRates = new Map([
    ["us-stud-2x4x8", { p: 3.98, c: "USD", s: "Home Depot", v: "2026-12-03" }],
    [
      "us-osb-7-16-4x8",
      { p: 12.58, c: "USD", s: "Home Depot", v: "2026-12-03" },
    ],
    [
      "us-drywall-1-2-4x8",
      { p: 16.34, c: "USD", s: "Home Depot", v: "2026-12-03" },
    ],
  ]);
  const sample = buildHomeSamples(
    "US",
    (slug: string) => usRates.get(slug) ?? null,
  );
  const structure = sample.tiers[1].packages.find(
    (pkg) => pkg.key === "structure",
  )!;

  it("prices a timber frame instead of sandcrete blockwork", () => {
    expect(structure.label).toBe("Timber frame, sheathing and gypsum board");
    expect(structure.lines.map((line) => line.label)).toEqual([
      "Framing studs 2x4x8",
      "OSB wall sheathing 7/16 in",
      "Gypsum board 1/2 in",
    ]);
  });

  it("counts studs at 406 mm centres, sheathing on the gross wall and board on both faces", () => {
    // Envelope: 77.4 m perimeter, 201.24 m2 gross, 173.61 m2 net, 2.6 m high.
    // Studs: 77.4 / 0.4064 = 190.45, so 191 bays plus four corner studs = 195.
    // Sheathing: 201.24 / 2.9729 = 67.69, so 68 sheets of 4 by 8 ft.
    // Board: 2 x 173.61 / 2.9729 = 116.79, so 117 sheets.
    const [studs, sheathing, board] = structure.lines;
    expect(studs.quantity).toBe(195);
    expect(sheathing.quantity).toBe(68);
    expect(board.quantity).toBe(117);
    // 195 x 3.98 = 776.10, 68 x 12.58 = 855.44, 117 x 16.34 = 1911.78.
    expect(studs.cost).toBe(776.1);
    expect(sheathing.cost).toBe(855.44);
    expect(board.cost).toBe(1911.78);
    expect(structure.total).toBe(3543.32);
  });

  it("leaves the Nigerian sample on blockwork", () => {
    const ng = buildHomeSamples();
    const ngStructure = ng.tiers[1].packages.find(
      (pkg) => pkg.key === "structure",
    )!;
    expect(ngStructure.label).toBe("Blockwork and floor slab");
  });
});
