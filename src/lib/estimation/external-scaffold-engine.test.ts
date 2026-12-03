import { describe, expect, it } from "vitest";
import {
  DEFAULT_DECK_WIDTH_M,
  LASHING_PER_JOINT_M,
  SCAFFOLD_SLUGS,
  calculateExternalScaffold,
  externalScaffoldGeometry,
  facadeScaffoldRequirement,
  type ExternalScaffoldInput,
} from "./external-scaffold-engine";

const base: ExternalScaffoldInput = {
  run_length_m: 30,
  height_m: 6,
  marketCode: "NG",
};

const prices = {
  [SCAFFOLD_SLUGS.tube]: 1800,
  [SCAFFOLD_SLUGS.coupler]: 2000,
  [SCAFFOLD_SLUGS.board]: 2200,
  [SCAFFOLD_SLUGS.tie]: 1500,
  [SCAFFOLD_SLUGS.bambooPole]: 2000,
  [SCAFFOLD_SLUGS.lashing]: 250,
  [SCAFFOLD_SLUGS.bambooPlank]: 1200,
  [SCAFFOLD_SLUGS.netting]: 900,
};

describe("external scaffold geometry", () => {
  it("sizes the frame from the shared engineering engine", () => {
    const { ok, geometry } = externalScaffoldGeometry(base);
    expect(ok).toBe(true);
    // 30 m at 2.4 m bays = 13 bays; 6 m at 2 m lifts = 3 lifts.
    expect(geometry?.bays).toBe(13);
    expect(geometry?.lifts).toBe(3);
    expect(geometry?.standards).toBe(28);
    expect(geometry?.ledgers).toBe(78);
    expect(geometry?.transoms).toBe(42);
    expect(geometry?.boards).toBe(156);
    expect(geometry?.ties).toBe(16);
    expect(geometry?.face_area_m2).toBe(180);
  });

  it("counts steel tube by the length each member is cut to", () => {
    const { geometry } = externalScaffoldGeometry(base);
    // 28 standards x 6 m + 78 ledgers x 2.4 m + 42 transoms x 1.05 m
    expect(geometry?.tube_lm).toBe(399.3);
    expect(geometry?.couplers).toBe(240);
    expect(geometry?.board_lm).toBe(374.4);
  });

  it("counts bamboo as poles, lashings and planks", () => {
    const { geometry } = externalScaffoldGeometry({
      ...base,
      system: "bamboo",
    });
    // 6 m standards need one 6 m pole each, plus a pole per ledger and transom.
    expect(geometry?.bamboo_poles).toBe(28 + 78 + 42);
    expect(geometry?.lashings).toBe(240);
    expect(geometry?.lashing_m).toBe(240 * LASHING_PER_JOINT_M);
    expect(geometry?.bamboo_plank_m).toBe(374.4);
    expect(geometry?.system).toBe("bamboo");
  });

  it("adds a second pole per standard when the lift is taller than the stock", () => {
    const { geometry } = externalScaffoldGeometry({
      ...base,
      system: "bamboo",
      height_m: 9,
    });
    // 9 m / 6 m stock = 2 poles per standard.
    expect(geometry?.bamboo_poles).toBe(28 * 2 + geometry!.ledgers + geometry!.transoms);
  });

  it("wraps the elevation in netting only when asked", () => {
    expect(externalScaffoldGeometry(base).geometry?.netting_m2).toBe(0);
    expect(
      externalScaffoldGeometry({ ...base, netting: true }).geometry?.netting_m2,
    ).toBe(180);
  });

  it("refuses heights, lifts, bays and decks outside the schedule", () => {
    expect(externalScaffoldGeometry({ ...base, height_m: 80 }).ok).toBe(false);
    expect(externalScaffoldGeometry({ ...base, lift_height_m: 1 }).ok).toBe(false);
    expect(externalScaffoldGeometry({ ...base, bay_length_m: 0.5 }).ok).toBe(false);
    expect(externalScaffoldGeometry({ ...base, deck_width_m: 0.3 }).ok).toBe(false);
    expect(externalScaffoldGeometry({ ...base, run_length_m: 0 }).ok).toBe(false);
  });

  it("warns that tall scaffolds and bamboo are designed temporary works", () => {
    const tall = externalScaffoldGeometry({ ...base, height_m: 18 });
    expect(tall.geometry?.warnings.join(" ")).toMatch(/designed temporary works/i);
    const bamboo = externalScaffoldGeometry({ ...base, system: "bamboo" });
    expect(bamboo.geometry?.warnings.join(" ")).toMatch(/not a designed structural system/i);
  });

  it("gives the facade-finish calculators the same scaffold counts", () => {
    const requirement = facadeScaffoldRequirement({
      face_area_m2: 180,
      height_m: 6,
    });
    const { geometry } = externalScaffoldGeometry(base);
    expect(requirement).not.toBeNull();
    expect(requirement?.standards).toBe(geometry?.standards);
    expect(requirement?.ledgers).toBe(geometry?.ledgers);
    expect(requirement?.transoms).toBe(geometry?.transoms);
    expect(requirement?.boards).toBe(geometry?.boards);
    expect(requirement?.ties).toBe(geometry?.ties);
  });

  it("returns null rather than a guess when the facade has no measurements", () => {
    expect(facadeScaffoldRequirement({ face_area_m2: 0, height_m: 6 })).toBeNull();
    expect(facadeScaffoldRequirement({ face_area_m2: 100, height_m: 0 })).toBeNull();
  });
});

describe("external scaffold pricing", () => {
  it("prices tube, couplers, boards and ties", () => {
    const result = calculateExternalScaffold(base, prices);
    expect(result.ok).toBe(true);
    expect(result.incomplete).toBe(false);
    const byKey = Object.fromEntries(result.lines.map((l) => [l.key, l]));
    expect(byKey.tube.quantity).toBe(399.3);
    expect(byKey.tube.line_total).toBe(718740);
    expect(byKey.couplers.line_total).toBe(480000);
    expect(byKey.boards.line_total).toBe(823680);
    expect(byKey.ties.line_total).toBe(24000);
    expect(result.grand_total).toBe(2046420);
  });

  it("prices the bamboo rail from its own materials", () => {
    const result = calculateExternalScaffold(
      { ...base, system: "bamboo" },
      prices,
    );
    const byKey = Object.fromEntries(result.lines.map((l) => [l.key, l]));
    expect(byKey["bamboo-poles"].quantity).toBe(148);
    expect(byKey["bamboo-poles"].line_total).toBe(296000);
    expect(byKey.lashings.line_total).toBe(90000);
    expect(byKey.planks.line_total).toBe(449280);
    expect(result.grand_total).toBe(859280);
    // The tube lines must not appear on a bamboo takeoff.
    expect(byKey.tube).toBeUndefined();
    expect(byKey.couplers).toBeUndefined();
  });

  it("adds netting as its own line when the elevation is wrapped", () => {
    const result = calculateExternalScaffold({ ...base, netting: true }, prices);
    const netting = result.lines.find((l) => l.key === "netting");
    expect(netting?.quantity).toBe(180);
    expect(netting?.line_total).toBe(162000);
  });

  it("never presents a partial total as a total", () => {
    const result = calculateExternalScaffold(base, {
      [SCAFFOLD_SLUGS.tube]: 1800,
    });
    expect(result.material_subtotal).toBeNull();
    expect(result.incomplete).toBe(true);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(result.lines.every((l) => l.quantity !== null)).toBe(true);
  });

  it("states that hire and labour are outside the material total", () => {
    const result = calculateExternalScaffold(base, prices);
    const text = result.warnings.join(" ");
    expect(text).toMatch(/hired rather than bought/i);
    expect(text).toMatch(/Erection labour/i);
    expect(result.tax_status).toBe("tax_not_determined");
  });

  it("uses the deck width it was given for the transoms", () => {
    const narrow = externalScaffoldGeometry({ ...base, deck_width_m: 0.7 });
    const wide = externalScaffoldGeometry({ ...base, deck_width_m: 1.4 });
    expect(narrow.geometry!.tube_lm).toBeLessThan(wide.geometry!.tube_lm);
    expect(DEFAULT_DECK_WIDTH_M).toBeGreaterThan(0.6);
  });
});
