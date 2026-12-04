import { describe, expect, it } from "vitest";
import {
  hingesForDoor,
  packPanels,
  planFabrication,
  steelSection,
  STEEL_SECTIONS,
  type FabricationQuantities,
} from "./joinery-fabrication";
import { calculateJoineryMetalwork } from "./joinery-metalwork-engine";

const none: FabricationQuantities = {
  burglaryOpenings: [],
  burglaryVerticalSpacingM: 0.1,
  burglaryHorizontalSpacingM: 0.3,
  railingRunM: 0,
  railingHeightM: 0,
  railingPosts: 0,
  railingBars: 0,
  baseCabinets: 0,
  wallUnits: 0,
  wardrobeRunM: 0,
  wardrobeHeightM: 0,
  wardrobeBays: 0,
  wardrobeDoors: 0,
};

describe("steel sections", () => {
  it("weighs sections from geometry at 7,850 kg/m³", () => {
    // 16 mm square: 0.016² × 7850 = 2.0096 kg/m
    expect(steelSection("sq16").kgPerM).toBeCloseTo(2.01, 2);
    // 50×50×2.5 SHS: (4·50·2.5 − 4·2.5²) mm² = 475 mm² → 3.729 kg/m
    expect(steelSection("shs50x2.5").kgPerM).toBeCloseTo(3.729, 3);
    expect(new Set(STEEL_SECTIONS.map((s) => s.id)).size).toBe(
      STEEL_SECTIONS.length,
    );
  });
});

describe("planFabrication steel", () => {
  it("cuts burglary bars from stock lengths and checks the gap", () => {
    const plan = planFabrication(
      { ...none, burglaryOpenings: [{ widthM: 1.2, heightM: 1.2, count: 4 }] },
      {},
    );
    const bars = plan.steel.find((l) => l.sectionId === "sq16")!;
    // 13 verticals × 4 openings of 1.2 m; four 1.2 m bars fit a 6 m length with kerf.
    expect(bars.pieces).toBe(52);
    expect(bars.cutLengthM).toBeCloseTo(62.4, 3);
    expect(bars.stockLengths).toBe(13);
    expect(bars.kg).toBeCloseTo(13 * 6 * steelSection("sq16").kgPerM, 1);
    // 1200 / 12 spaces = 100 mm centres, less a 16 mm bar = 84 mm.
    expect(plan.checks[0]).toMatchObject({ pass: true });
    expect(plan.checks[0].detail).toMatch(/84 mm gaps/);
  });

  it("fails the gap when the local limit is tighter", () => {
    const plan = planFabrication(
      { ...none, burglaryOpenings: [{ widthM: 1.2, heightM: 1.2, count: 1 }] },
      { steel: { maxClearGapMm: 75 } },
    );
    expect(plan.checks[0].pass).toBe(false);
  });

  it("checks guard height against the entered minimum", () => {
    const q = {
      ...none,
      railingRunM: 3.6,
      railingHeightM: 0.9,
      railingPosts: 3,
      railingBars: 32,
    };
    const ok = planFabrication(q, { steel: { minGuardHeightM: 0.9 } });
    const low = planFabrication(q, { steel: { minGuardHeightM: 1.1 } });
    const height = (p: typeof ok) =>
      p.checks.find((c) => /guard height/.test(c.label))!.pass;
    expect(height(ok)).toBe(true);
    expect(height(low)).toBe(false);
  });

  it("reports a piece longer than the stock instead of splitting it", () => {
    const plan = planFabrication(
      { ...none, burglaryOpenings: [{ widthM: 0.5, heightM: 7, count: 1 }] },
      {},
    );
    expect(plan.steel.find((l) => l.sectionId === "sq16")!.overLength).toBe(6);
    expect(plan.warnings.join(" ")).toMatch(/longer than the 6 m stock/);
  });
});

describe("packPanels", () => {
  it("packs two half sheets onto one sheet and no fewer than the area needs", () => {
    const half = { l: 1200, w: 600 };
    expect(packPanels([half, half], 2440, 1220, 4, 10, true).sheets).toBe(1);
    const many = Array.from({ length: 30 }, () => ({ l: 720, w: 560 }));
    const r = packPanels(many, 2440, 1220, 4, 10, true);
    const area = (30 * 720 * 560) / (2440 * 1220);
    expect(r.sheets).toBeGreaterThanOrEqual(Math.ceil(area));
  });

  it("keeps grain on fronts and rejects a panel bigger than the sheet", () => {
    expect(() =>
      packPanels([{ l: 2500, w: 600 }], 2440, 1220, 4, 10, true),
    ).toThrow(/does not fit/);
    // 1100 long × 2000 wide only fits turned, which grain forbids.
    expect(() =>
      packPanels([{ l: 1100, w: 2000 }], 2440, 1220, 4, 10, false),
    ).toThrow(/does not fit/);
  });

  it("adds hinges by door height", () => {
    expect(hingesForDoor(717)).toBe(2);
    expect(hingesForDoor(1500)).toBe(3);
    expect(hingesForDoor(2397)).toBe(5);
  });
});

describe("engine with a fabrication plan", () => {
  it("keeps the module counts and adds sheets, hinges and steel", () => {
    const counts = calculateJoineryMetalwork({ kitchenBaseRunM: 3.6 });
    expect(counts.fabrication).toBeNull();
    const r = calculateJoineryMetalwork({
      kitchenBaseRunM: 3.6,
      kitchenWallUnitCount: 4,
      wardrobeRunM: 2.4,
      wardrobeHeightM: 2.4,
      fabrication: {},
    });
    expect(r.lines.map((l) => l.key)).toContain("base-cabinets");
    // 6 base × 2 + 4 wall × 2 + 4 wardrobe doors × 5 hinges.
    expect(r.fabrication!.board!.hinges).toBe(40);
    // 6 base × 5 parts + 4 wall × 6 + 2 bays × 5, plus 14 doors.
    expect(r.fabrication!.board!.parts).toBe(30 + 24 + 10 + 14);
    expect(r.fabrication!.board!.carcassSheets).toBeGreaterThan(0);
  });

  it("passes standard wardrobe doors on the 600 mm module", () => {
    const r = calculateJoineryMetalwork({
      wardrobeRunM: 1.3,
      wardrobeHeightM: 2.2,
      fabrication: {},
    });
    // 1.3 m → two bays of 650 mm with three doors split two per bay: no wide door.
    expect(r.fabrication!.checks).toHaveLength(0);
  });
});
