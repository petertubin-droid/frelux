import { describe, expect, it } from "vitest";
import {
  anchorsForSegment,
  calculateSteelFraming,
  commonStudsForRun,
  defaultSteelFramingInput,
  findProfile,
  framingMarketProfile,
  nestIntoStock,
  screwsPerBoard,
  sectionMass,
  steelFramingCsv,
  studsDisplacedByOpening,
  type SteelFramingInput,
} from "./steel-framing";

/** One load-bearing 6 m wall with a window, every figure checked by hand. */
function oneWall(
  overrides: Partial<SteelFramingInput> = {},
): SteelFramingInput {
  const base = defaultSteelFramingInput("GB");
  return {
    ...base,
    studSpacingMm: 600,
    studProfileId: "C100x50x10-1.2",
    trackProfileId: "U102x50-1.2",
    headerProfileId: "C150x50x15-1.5",
    headerType: "box",
    corners: 0,
    junctions: 0,
    sheathingFaces: 0,
    supply: "cut_to_length",
    bridgingIntervalMm: 1200,
    walls: [
      {
        name: "W1",
        lengthMm: 6000,
        heightMm: 2400,
        role: "loadbearing",
        quantity: 1,
        openings: [{ widthMm: 1200, heightMm: 1200, sillMm: 900, count: 1 }],
      },
    ],
    ...overrides,
  };
}

const line = (r: ReturnType<typeof calculateSteelFraming>, role: string) =>
  r.members.find((m) => m.role === role);

describe("layout rules", () => {
  it("puts a stud at each end of the run", () => {
    expect(commonStudsForRun(6000, 600)).toBe(11);
    expect(commonStudsForRun(6100, 600)).toBe(12);
    expect(commonStudsForRun(406.4 * 30, 406.4)).toBe(31);
  });
  it("removes only the layout positions strictly inside an opening", () => {
    expect(studsDisplacedByOpening(1200, 600)).toBe(1);
    expect(studsDisplacedByOpening(900, 600)).toBe(1);
    expect(studsDisplacedByOpening(500, 600)).toBe(0);
    expect(studsDisplacedByOpening(2400, 600)).toBe(3);
  });
  it("anchors each end and at no more than the spacing between", () => {
    expect(anchorsForSegment(6000, 1200, 300)).toBe(6);
    expect(anchorsForSegment(500, 1200, 300)).toBe(2);
    expect(anchorsForSegment(0, 1200, 300)).toBe(0);
  });
  it("screws a 1200 x 2400 board on three stud lines", () => {
    // 2 edge lines at 150 mm (17 each) + 1 field line at 300 mm (9).
    expect(screwsPerBoard(1200, 2400, 600, 150, 300)).toBe(43);
  });
});

describe("section mass", () => {
  it("uses the square-corner centreline of a lipped C", () => {
    const p = findProfile("C100x50x10-1.2")!;
    const m = sectionMass(p);
    expect(m.developedMm).toBeCloseTo(98.8 + 2 * 48.8 + 2 * 9.4, 6);
    expect(m.areaMm2).toBeCloseTo(215.2 * 1.2, 6);
    expect(m.steelKgPerM).toBeCloseTo((258.24 * 7850) / 1e6, 6);
    expect(m.coatingKgPerM).toBeCloseTo(0.275 * 0.2152, 6);
  });
  it("names SSMA designations on their design thickness", () => {
    const p = findProfile("362S162-54")!;
    expect(p.webMm).toBeCloseTo(92.075, 3);
    expect(p.bmtMm).toBeCloseTo(1.438, 3);
    expect(p.lipMm).toBeCloseTo(12.7, 2);
    expect(findProfile("362T125-54")!.lipMm).toBe(0);
  });
});

describe("one load-bearing wall with a window", () => {
  const r = calculateSteelFraming(oneWall());

  it("counts common, king and jack studs", () => {
    expect(line(r, "common_stud")).toMatchObject({
      pieces: 10,
      cutLengthMm: 2397,
    });
    expect(line(r, "king_stud")).toMatchObject({
      pieces: 2,
      cutLengthMm: 2397,
    });
    expect(line(r, "jack_stud")).toMatchObject({
      pieces: 2,
      cutLengthMm: 2098,
    });
  });
  it("builds a box header with a matching deep track", () => {
    expect(line(r, "header_c")).toMatchObject({ pieces: 2, cutLengthMm: 1300 });
    expect(line(r, "header_track")).toMatchObject({
      pieces: 2,
      cutLengthMm: 1300,
      profileId: "U152x50-1.5",
    });
  });
  it("adds cripples above the header and below the sill", () => {
    expect(line(r, "cripple_above")).toMatchObject({
      pieces: 1,
      cutLengthMm: 148,
    });
    expect(line(r, "cripple_below")).toMatchObject({
      pieces: 1,
      cutLengthMm: 897,
    });
    expect(line(r, "sill_track")).toMatchObject({
      pieces: 1,
      cutLengthMm: 1500,
    });
  });
  it("runs tracks the full length when there is no door", () => {
    expect(line(r, "top_track")).toMatchObject({
      pieces: 1,
      cutLengthMm: 6000,
    });
    expect(line(r, "bottom_track")).toMatchObject({
      pieces: 1,
      cutLengthMm: 6000,
    });
  });
  it("places one bridging row with strap both sides and blocking", () => {
    expect(line(r, "bridging_strap")).toMatchObject({
      pieces: 2,
      cutLengthMm: 6000,
    });
    expect(line(r, "bridging_block")).toMatchObject({
      pieces: 3,
      cutLengthMm: 550,
    });
  });
  it("totals screws and anchors from the stated rules", () => {
    // header 24, cripples 8, studs 56, bridging 36
    expect(r.totals.framingScrews).toBe(124);
    expect(r.totals.anchors).toBe(6);
  });
  it("reports gross and net wall area", () => {
    expect(r.totals.grossWallAreaM2).toBe(14.4);
    expect(r.totals.netWallAreaM2).toBe(12.96);
  });
  it("sums steel by profile from the cut list", () => {
    const studs = r.byProfile.find((p) => p.profile.id === "C100x50x10-1.2")!;
    // 12 x 2397 + 2 x 2098 + 148 + 897 + 3 x 550 = 35,655 mm
    expect(studs.pieces).toBe(19);
    expect(studs.totalLengthM).toBeCloseTo(35.655, 3);
    expect(studs.massKg).toBeCloseTo(
      35.655 * sectionMass(studs.profile).totalKgPerM,
      2,
    );
    const sum = r.byProfile.reduce((a, p) => a + p.massKg, 0);
    expect(r.totals.steelMassKg).toBeCloseTo(sum, 2);
  });
  it("prices nothing without rates", () => {
    expect(r.cost.total).toBeNull();
    expect(r.cost.steel).toBeNull();
  });
  it("is deterministic", () => {
    expect(calculateSteelFraming(oneWall())).toEqual(r);
  });
});

describe("partition with a door", () => {
  const r = calculateSteelFraming(
    oneWall({
      walls: [
        {
          name: "P1",
          lengthMm: 3000,
          heightMm: 2400,
          role: "partition",
          quantity: 1,
          openings: [{ widthMm: 900, heightMm: 2100, sillMm: 0, count: 1 }],
        },
      ],
    }),
  );
  it("uses a head track, no jacks and no header", () => {
    // 3 m at 600 centres is six layout positions (0 to 3000); the centred
    // 900 mm door takes the two that fall inside its rough opening (1200 and
    // 1800), and a king stud goes either side of it.
    expect(line(r, "common_stud")!.pieces).toBe(4);
    expect(line(r, "king_stud")!.pieces).toBe(2);
    expect(line(r, "jack_stud")).toBeUndefined();
    expect(line(r, "header_c")).toBeUndefined();
    expect(line(r, "head_track")).toMatchObject({
      pieces: 1,
      cutLengthMm: 1200,
    });
    // The two layout positions the door displaces carry on above the head
    // track as cripples, which is what a framer cuts over a door.
    expect(line(r, "cripple_above")).toMatchObject({
      pieces: 2,
      cutLengthMm: 297,
    });
  });
  it("cuts the bottom track out at the door and anchors both sides", () => {
    expect(line(r, "bottom_track")!.cutLengthMm).toBe(2100);
    expect(r.totals.anchors).toBe(4);
    expect(line(r, "sill_track")).toBeUndefined();
  });
});

describe("repeat walls, boards and stock", () => {
  it("multiplies identical walls by their quantity", () => {
    const one = calculateSteelFraming(oneWall());
    const w = oneWall();
    w.walls[0].quantity = 3;
    const three = calculateSteelFraming(w);
    expect(line(three, "common_stud")!.pieces).toBe(30);
    expect(three.totals.anchors).toBe(18);
    expect(three.totals.steelMassKg).toBeCloseTo(one.totals.steelMassKg * 3, 1);
  });
  it("covers the net face with boards and an offcut allowance", () => {
    const r = calculateSteelFraming(
      oneWall({ sheathingFaces: 2, boardWastePct: 10 }),
    );
    // 12.96 m2 x 2 faces x 1.10 / 2.88 m2 = 9.9 -> 10 boards
    expect(r.totals.boards).toBe(10);
    expect(r.totals.boardScrews).toBe(430);
  });
  it("nests pieces into stock first-fit decreasing", () => {
    expect(nestIntoStock([4000, 2000, 2000, 1000], 6000, 0)).toMatchObject({
      bars: 2,
      offcutPct: 25,
    });
    expect(nestIntoStock([4000, 2000, 2000, 1000], 6000, 3).bars).toBe(2);
    expect(() => nestIntoStock([7000], 6000, 0)).toThrow(/longer than/);
  });
  it("buys stock bars and splits long tracks", () => {
    const r = calculateSteelFraming(
      oneWall({ supply: "stock", stockLengthMm: 3600, kerfMm: 3 }),
    );
    const track = r.byProfile.find((p) => p.profile.id === "U102x50-1.2")!;
    expect(track.stockBars).toBeGreaterThanOrEqual(
      Math.ceil((12000 + 1500) / 3600),
    );
    expect(track.offcutPct).toBeGreaterThanOrEqual(0);
  });
  it("prices from the rates the user enters", () => {
    const r = calculateSteelFraming(
      oneWall({
        rates: { steelPerTonne: 1000, screwsPerThousand: 50, anchorEach: 2 },
      }),
    );
    expect(r.cost.steel).toBeCloseTo(r.totals.steelMassWithAllowanceKg, 2);
    expect(r.cost.screws).toBeCloseTo((124 / 1000) * 50, 2);
    expect(r.cost.anchors).toBe(12);
    expect(r.cost.boards).toBeNull();
    expect(r.cost.total).toBeCloseTo(r.cost.steel! + r.cost.screws! + 12, 2);
  });
});

describe("floors and roofs", () => {
  it("lays joists across the floor width with rim tracks", () => {
    const base = oneWall();
    const r = calculateSteelFraming({
      ...base,
      walls: [],
      floor: {
        ...base.floor,
        enabled: true,
        joistLengthMm: 4000,
        floorWidthMm: 4000,
        spacingMm: 400,
        joistProfileId: "C200x50x15-1.5",
        rimProfileId: "U202x50-1.5",
        blockingIntervalMm: 3600,
        subfloor: false,
      },
    });
    expect(line(r, "floor_joist")).toMatchObject({
      pieces: 11,
      cutLengthMm: 3997,
    });
    expect(line(r, "rim_track")).toMatchObject({
      pieces: 2,
      cutLengthMm: 4000,
    });
    expect(line(r, "web_stiffener")!.pieces).toBe(22);
    expect(line(r, "floor_blocking")).toMatchObject({
      pieces: 10,
      cutLengthMm: 350,
    });
  });
  it("cuts gable rafters on the slope", () => {
    const base = oneWall();
    const r = calculateSteelFraming({
      ...base,
      walls: [],
      roof: {
        ...base.roof,
        enabled: true,
        spanMm: 9000,
        lengthMm: 12000,
        pitchDeg: 25,
        overhangMm: 450,
        spacingMm: 600,
        rafterProfileId: "C200x50x15-1.5",
      },
    });
    const expected = Math.floor(4950 / Math.cos((25 * Math.PI) / 180));
    expect(line(r, "rafter")).toMatchObject({
      pieces: 42,
      cutLengthMm: expected,
    });
    expect(line(r, "ceiling_joist")).toMatchObject({
      pieces: 21,
      cutLengthMm: 9000,
    });
  });
});

describe("validation and warnings", () => {
  it("rejects openings wider than the wall", () => {
    const w = oneWall();
    w.walls[0].openings = [
      { widthMm: 4000, heightMm: 1000, sillMm: 900, count: 2 },
    ];
    expect(() => calculateSteelFraming(w)).toThrow(/wider than/);
  });
  it("rejects nonsense numbers", () => {
    expect(() => calculateSteelFraming(oneWall({ studSpacingMm: 0 }))).toThrow(
      /Stud spacing/,
    );
    const w = oneWall();
    w.walls[0].heightMm = Number.NaN;
    expect(() => calculateSteelFraming(w)).toThrow(/height/);
    expect(() =>
      calculateSteelFraming(oneWall({ studProfileId: "nope" })),
    ).toThrow(/unknown profile/);
  });
  it("warns when the header will not fit under the top track", () => {
    const w = oneWall();
    w.walls[0].openings = [
      { widthMm: 900, heightMm: 2300, sillMm: 0, count: 1 },
    ];
    const r = calculateSteelFraming(w);
    expect(r.warnings.some((m) => /taller than the wall/.test(m))).toBe(true);
  });
  it("warns about wide centres", () => {
    const r = calculateSteelFraming(oneWall({ studSpacingMm: 800 }));
    expect(r.warnings.some((m) => /wider than the usual/.test(m))).toBe(true);
  });
});

describe("markets", () => {
  it("discloses a market it has no reference for instead of guessing one", () => {
    const unknown = framingMarketProfile("ZZ");
    expect(unknown.referencesMaintained).toBe(false);
    expect(unknown.references).toEqual([]);
    // The metric family is a starting point, and the page must say so.
    expect(unknown.units).toBe("metric");
    expect(unknown.note).toMatch(/does not maintain/i);
    expect(unknown.note).toMatch(/licensed local engineer/i);

    // A maintained market names its documents.
    const uk = framingMarketProfile("GB");
    expect(uk.referencesMaintained).toBe(true);
    expect(uk.references.length).toBeGreaterThan(0);
  });

  it("uses imperial defaults and SSMA sections in the US", () => {
    const m = framingMarketProfile("US");
    expect(m.units).toBe("imperial");
    expect(m.defaultSpacingMm).toBe(406);
    expect(m.references.join(" ")).toMatch(/AISI S240/);
    const r = calculateSteelFraming(defaultSteelFramingInput("US"));
    expect(r.totals.steelMassKg).toBeGreaterThan(0);
    expect(r.byProfile.every((p) => p.stockBars !== null)).toBe(true);
  });
  it("roll-forms to length in Australia", () => {
    const m = framingMarketProfile("AU");
    expect(m.defaultSupply).toBe("cut_to_length");
    expect(m.references.join(" ")).toMatch(/AS\/NZS 4600/);
  });
  it("names the Eurocode with a national annex in EU markets", () => {
    expect(framingMarketProfile("DE").references[0]).toMatch(/EN 1993-1-3/);
    expect(framingMarketProfile("NL").referencesMaintained).toBe(true);
  });
  it("says so where no reference is maintained", () => {
    const m = framingMarketProfile("NG");
    expect(m.referencesMaintained).toBe(false);
    const r = calculateSteelFraming(defaultSteelFramingInput("NG"));
    expect(r.warnings.some((w) => /does not maintain/.test(w))).toBe(true);
  });
  it.each([
    "US",
    "GB",
    "CN",
    "IT",
    "AU",
    "IN",
    "NG",
    "MX",
    "SA",
    "CA",
    "DE",
    "JP",
    "NL",
    "ZA",
    "",
  ])("runs the default house for %s", (code) => {
    const input = defaultSteelFramingInput(code);
    input.floor.enabled = true;
    input.roof.enabled = true;
    const r = calculateSteelFraming(input);
    expect(r.totals.steelMassKg).toBeGreaterThan(100);
    expect(r.members.every((m) => m.pieces > 0 && m.cutLengthMm > 0)).toBe(
      true,
    );
    expect(steelFramingCsv(r).split("\n").length).toBeGreaterThan(10);
  });
});
