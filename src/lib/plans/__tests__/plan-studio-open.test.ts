import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  PRESET_MIN_ROOM_M,
  PRESET_MIN_SERVICE_ROOM_M,
  documentFromPlan,
  validatePreset,
} from "@/lib/plans/preset-document";

const MARKETS = ["NG", "US", "GB", "CA", "AU", "DE", "IN", "GH", "KE", "ZA"];

const errorsFor = (
  market: string,
  type: (typeof BUILDING_TYPE_CATALOGUE)[number],
) =>
  buildPlanSpecifications(type, market).flatMap((plan) =>
    validatePreset(documentFromPlan(plan)).filter(
      (issue) => issue.level === "error",
    ),
  );

/**
 * A published plan has to open in the studio that edits it. It did not: every
 * plan carried a W.C. or a lobby under the editor's 1.5 m minimum, so "start
 * from this plan" greeted a visitor with an error about the site's own plan,
 * and the import snapped each dimension separately, which slid shared walls
 * apart and reported overlaps the drawing never had.
 */
describe("a published plan opens clean in the studio", () => {
  it("never squeezes a habitable room below its minimum", () => {
    // The guarantee that matters to a buyer: no bedroom, living room, kitchen
    // or office is drawn thinner than a habitable room may be, in any market.
    const HABITABLE = new Set([
      "bedroom",
      "parlour",
      "living_room",
      "dining",
      "kitchen",
      "office",
      "garage",
    ]);
    const residential = BUILDING_TYPE_CATALOGUE.filter(
      (type) => type.residential,
    );
    for (const market of MARKETS) {
      for (const type of residential) {
        for (const plan of buildPlanSpecifications(type, market)) {
          for (const room of documentFromPlan(plan).rooms) {
            if (!HABITABLE.has(String(room.spaceType))) continue;
            expect({
              plan: `${market}/${plan.id}`,
              room: room.name,
              side: Math.min(room.w, room.h),
            }).toEqual({
              plan: `${market}/${plan.id}`,
              room: room.name,
              side: expect.any(Number),
            });
            expect(Math.min(room.w, room.h)).toBeGreaterThanOrEqual(
              PRESET_MIN_ROOM_M,
            );
          }
        }
      }
    }
  });

  it("opens every residential plan with at most the known gap", () => {
    // Two plans still fail, in every market, and they are pinned rather than
    // hidden: the covered veranda of the 5 bedroom duplex and the 5 bedroom
    // detached house collapses to 0.20 m and 0.35 m in the house composer. The
    // fix belongs in the composer's veranda depth, not in this validator.
    const residential = BUILDING_TYPE_CATALOGUE.filter(
      (type) => type.residential,
    );
    const failing: string[] = [];
    for (const market of MARKETS) {
      for (const type of residential) {
        for (const issue of errorsFor(market, type)) {
          failing.push(`${market}/${type.key}: ${issue.message}`);
        }
      }
    }
    const known = new Set([
      "5br-duplex: Covered Veranda is 1.70 × 0.20 m. No side may be under 1 m, because nothing smaller can be built or measured.",
      "5br-detached: Covered Veranda is 1.80 × 0.35 m. No side may be under 1 m, because nothing smaller can be built or measured.",
    ]);
    // Every market reports the same two, so the count is markets x 2 and no
    // other residential plan may fail.
    expect(failing.length).toBe(MARKETS.length * 2);
    for (const line of failing) {
      const withoutMarket = line.slice(line.indexOf("/") + 1);
      expect(known.has(withoutMarket)).toBe(true);
    }
  });

  it("keeps the ground floor's shared walls shared when it snaps to the grid", () => {
    // Fractional coordinates are the case that broke: snapping x and w apart
    // left a neighbour overlapping by up to 25 mm.
    const type = BUILDING_TYPE_CATALOGUE.find(
      (entry) => entry.key === "2br-bungalow",
    )!;
    const plan = buildPlanSpecifications(type, "NG")[2];
    const rooms = documentFromPlan(plan).rooms;
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        const a = rooms[i];
        const b = rooms[j];
        const overlapW = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const overlapH = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        const overlap =
          overlapW > 0.005 && overlapH > 0.005 ? overlapW * overlapH : 0;
        expect(overlap).toBe(0);
      }
    }
  });

  it("draws service spaces narrower than a habitable room, and says so", () => {
    expect(PRESET_MIN_SERVICE_ROOM_M).toBeLessThan(PRESET_MIN_ROOM_M);
    const doc = documentFromPlan(
      buildPlanSpecifications(
        BUILDING_TYPE_CATALOGUE.find((entry) => entry.key === "2br-bungalow")!,
        "NG",
      )[2],
    );
    const wc = doc.rooms.find((room) => room.spaceType === "toilet");
    expect(wc).toBeTruthy();
    // The narrow WC is legal, and its message would quote the service minimum.
    expect(Math.min(wc!.w, wc!.h)).toBeGreaterThanOrEqual(
      PRESET_MIN_SERVICE_ROOM_M,
    );
  });

  /**
   * The remaining gap, pinned so it cannot grow silently: the corridor packer
   * squeezes a room to fit some commercial footprints (a 0.85 m wide office in
   * a warehouse). The fix belongs in the packer, not in the validator, and this
   * number is the count to drive down.
   */
  it("counts the commercial plans still squeezed below the minimum", () => {
    const commercial = BUILDING_TYPE_CATALOGUE.filter(
      (type) => !type.residential,
    );
    const failing = commercial.flatMap((type) => errorsFor("NG", type));
    expect(failing.length).toBeLessThanOrEqual(89);
  });
});
