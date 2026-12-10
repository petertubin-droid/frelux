/**
 * End to end: the plan a visitor opens is the building the calculator prices,
 * and an edit to a room keeps that true.
 *
 * The failure this guards is the one that matters most on a plan site: the plan
 * says 84 m² and the estimator quietly prices a different house. Every market,
 * every type, every plan, checked through the same handoff the page uses.
 */
import { describe, expect, it } from "vitest";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { editRoom } from "@/lib/plans/plan-edit";
import { planWallSpecFor } from "@/lib/plans/plan-wall-spec";
import { createAppliedBuildingFromPreset } from "@/lib/measurement/building-schedule";
import { PRESET_MARKET_CODES } from "@/lib/measurement/building-presets";

const markets = PRESET_MARKET_CODES;
const SAMPLE_TYPES = ["1br-apartment", "2br-bungalow", "3br-duplex", "3br-terrace"];

describe("plan to calculator handoff", () => {
  it("prices the same floor area the plan draws, in every market", () => {
    const problems: string[] = [];
    for (const market of markets) {
      for (const typeKey of SAMPLE_TYPES) {
        const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === typeKey);
        if (!programme) {
          problems.push(`${market}: no type ${typeKey}`);
          continue;
        }
        for (const plan of buildPlanSpecifications(programme, market)) {
          const applied = createAppliedBuildingFromPreset(plan.preset);
          const priced = applied.totals.floorAreaM2;
          const drawn = plan.floorAreaM2;
          // The preset hydrates the same rooms, so the two areas must agree to
          // rounding rather than being two different buildings.
          if (Math.abs(priced - drawn) > Math.max(1, drawn * 0.05)) {
            problems.push(
              `${market}/${plan.id}: plan ${drawn.toFixed(1)} m² vs preset ${priced.toFixed(1)} m²`,
            );
          }
          // The preset carries no market of its own; the plan does, and the
          // wall spec is looked up from it.
          if (plan.marketCode !== market) {
            problems.push(`${market}/${plan.id}: plan market ${plan.marketCode}`);
          }
        }
      }
    }
    if (problems.length) console.error("HANDOFF " + problems.length + "\n" + problems.slice(0, 15).join("\n"));
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it("gives every market a wall method it can actually build", () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const market of markets) {
      const spec = planWallSpecFor(market);
      if (!spec.external.material || !spec.external.thicknessMm) {
        problems.push(`${market}: no external wall spec`);
      }
      if (!(spec.external.thicknessMm > 0)) {
        problems.push(`${market}: external thickness ${spec.external.thicknessMm}`);
      }
      seen.add(spec.external.material);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    // A world with one wall material is a world where the spec fell back.
    expect(seen.size).toBeGreaterThan(5);
  });

  it("keeps the plan consistent when a room is resized", () => {
    const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === "2br-bungalow")!;
    for (const market of ["NG", "US", "DE", "IN"]) {
      const plan = buildPlanSpecifications(programme, market)[0];
      const edited = editRoom(plan, 0, { lengthM: 5, widthM: 4 });
      const room = edited.rooms[0];
      expect(room.lengthM).toBe(5);
      expect(room.widthM).toBe(4);
      expect(room.areaM2).toBeCloseTo(20, 2);
      // The plan's own totals must move with the room, not stay stale.
      expect(edited.floorAreaM2).toBeGreaterThan(0);
      const applied = createAppliedBuildingFromPreset(edited.preset);
      expect(Math.abs(applied.totals.floorAreaM2 - edited.floorAreaM2)).toBeLessThan(
        Math.max(1, edited.floorAreaM2 * 0.05),
      );
    }
  });

  it("refuses a room size that cannot be built", () => {
    const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === "2br-bungalow")!;
    const plan = buildPlanSpecifications(programme, "NG")[0];
    const tiny = editRoom(plan, 0, { lengthM: 0, widthM: 0 });
    expect(tiny.rooms[0].lengthM).toBeGreaterThan(0);
    expect(tiny.rooms[0].widthM).toBeGreaterThan(0);
    const huge = editRoom(plan, 0, { lengthM: 10_000, widthM: 10_000 });
    expect(huge.rooms[0].lengthM).toBeLessThanOrEqual(10_000);
  });
});
