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

  it("opens every residential plan with no gap left", () => {
    // This used to pin two known failures: the covered veranda of the 5 bedroom
    // duplex and detached house collapsed to 0.20 m and 0.35 m in every market,
    // because the composer turned any overhang deeper than 0.15 m into a room.
    // The composer now applies the plan document's own floor, so the count is
    // zero and this test says so rather than describing an allowance.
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
    expect(failing).toEqual([]);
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
   * The commercial packer used to squeeze rooms to fit a footprint: a warehouse
   * office came out 0.85 m wide and 89 rooms across the commercial types were
   * below the minimum. The packer now stops a strip before it thins a room, the
   * footprint grows when the programme cannot fit at the floors, a room longer
   * than the drawing limit is split, and the validator compares with the
   * drafting grid rather than against floating point noise. Zero is the number.
   */
  it("draws no commercial room below the minimum, in any market", () => {
    const commercial = BUILDING_TYPE_CATALOGUE.filter(
      (type) => !type.residential,
    );
    const failing: string[] = [];
    for (const market of MARKETS) {
      for (const type of commercial) {
        for (const issue of errorsFor(market, type)) {
          failing.push(`${market}/${type.key}: ${issue.message}`);
        }
      }
    }
    expect(failing).toEqual([]);
  });
});
