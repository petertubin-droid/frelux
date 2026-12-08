/**
 * Every market, every building type, every plan: the invariants that make a
 * plan usable rather than merely present. This walks the whole catalogue so a
 * market that silently falls back to another country's wall, or a type whose
 * rooms do not add up to its floor area, fails here instead of on a page.
 */
import { describe, expect, it } from "vitest";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { PRESET_MARKET_CODES } from "@/lib/measurement/building-presets";

const markets = PRESET_MARKET_CODES;

describe("plan presets across every market", () => {
  it("builds six plans for every type in every market", () => {
    const problems: string[] = [];
    for (const market of markets) {
      for (const programme of BUILDING_TYPE_CATALOGUE) {
        let plans;
        try {
          plans = buildPlanSpecifications(programme, market);
        } catch (error) {
          problems.push(`${market}/${programme.key}: threw ${String(error).slice(0, 80)}`);
          continue;
        }
        if (plans.length !== 6) {
          problems.push(`${market}/${programme.key}: ${plans.length} plans`);
        }
        for (const plan of plans) {
          if (plan.marketCode !== market) {
            problems.push(`${market}/${plan.id}: marketCode ${plan.marketCode}`);
          }
          if (!(plan.floorAreaM2 > 0)) {
            problems.push(`${market}/${plan.id}: floor ${plan.floorAreaM2}`);
          }
          if (plan.rooms.length === 0) {
            problems.push(`${market}/${plan.id}: no rooms`);
          }
          if (plan.walls.length === 0) {
            problems.push(`${market}/${plan.id}: no walls`);
          }
          const roomArea = plan.rooms.reduce(
            (sum, room) => sum + room.areaM2 * room.quantity,
            0,
          );
          const drift = Math.abs(roomArea - plan.floorAreaM2);
          if (drift > Math.max(0.5, plan.floorAreaM2 * 0.02)) {
            problems.push(
              `${market}/${plan.id}: rooms ${roomArea.toFixed(2)} vs floor ${plan.floorAreaM2.toFixed(2)}`,
            );
          }
          for (const room of plan.rooms) {
            if (!(room.areaM2 > 0) || !(room.lengthM > 0) || !(room.widthM > 0)) {
              problems.push(`${market}/${plan.id}: room ${room.name} has no size`);
            }
            // A bay window adds floor to the room, and the printed dimensions
            // are rounded, so the check allows the bay and one percent.
            const bay = room.bayAreaM2 ?? 0;
            const computed = room.lengthM * room.widthM + bay;
            const tolerance = Math.max(0.5, room.areaM2 * 0.01);
            if (Math.abs(computed - room.areaM2) > tolerance) {
              problems.push(
                `${market}/${plan.id}: room ${room.name} ${room.lengthM}x${room.widthM}+${bay} = ${computed.toFixed(2)} != ${room.areaM2}`,
              );
            }
          }
          for (const opening of plan.openings) {
            if (!(opening.widthMm > 0) || !(opening.heightMm > 0)) {
              problems.push(`${market}/${plan.id}: opening ${opening.code} unsized`);
            }
          }
        }
      }
    }
    if (problems.length > 0) {
      // eslint-disable-next-line no-console
      console.error("PROBLEMS " + problems.length + "\n" + problems.slice(0, 25).join("\n"));
    }
    expect(problems.slice(0, 20)).toEqual([]);
  });

  it("gives each market its own wall, not another country's", () => {
    const programme = BUILDING_TYPE_CATALOGUE[0];
    const walls = new Map<string, Set<string>>();
    for (const market of markets) {
      const plan = buildPlanSpecifications(programme, market)[0];
      const materials = new Set(plan.walls.map((wall) => wall.material));
      walls.set(market, materials);
    }
    // At least a few distinct walling materials across the world: a plan that
    // says "sandcrete" in Munich is the defect this guards.
    const distinct = new Set([...walls.values()].flatMap((set) => [...set]));
    expect(distinct.size).toBeGreaterThan(3);
    expect([...walls.get("DE") ?? []].join(" ")).not.toMatch(/sandcrete/i);
    expect([...walls.get("US") ?? []].join(" ")).toMatch(/stud|timber|frame|cmu|block/i);
  });
});
