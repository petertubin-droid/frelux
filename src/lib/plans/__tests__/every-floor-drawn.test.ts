/**
 * Every floor of a multi-storey plan is drawn.
 *
 * A duplex, a townhouse or a block of shops with a flat above was once drawn
 * as its ground floor alone: the rooms upstairs were costed, the drawing never
 * showed them. These tests walk the whole catalogue, every tier and variant,
 * in several markets, and fail if a type whose brief stands on more than one
 * floor loses a floor anywhere between the brief and the sheet: the room
 * schedule, the geometry, the drawing, a rebuild after an edit, or the doors.
 */

import { describe, expect, it } from "vitest";

import {
  BUILDING_TYPE_CATALOGUE,
  type BuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";
import { doorSchedule } from "@/lib/plans/circulation";
import {
  buildPlanSpecifications,
  rebuildPlan,
  type PlanSpecification,
} from "@/lib/plans/plan-presets";
import { planSvg } from "@/lib/plans/plan-svg";

const MARKETS = ["NG", "GB", "US", "KE"];
const FLOOR_TITLES = [
  "GROUND FLOOR PLAN",
  "FIRST FLOOR PLAN",
  "SECOND FLOOR PLAN",
];

/** Briefs that say, in words, the building stands on more than one floor. */
const MULTI =
  /duplex|storey|storied|maisonette|townhouse|semi-detached|above|upstairs|floors/i;

function floorsOf(plan: PlanSpecification): number[] {
  return [...new Set(plan.geometry.placed.map((r) => r.floor ?? 0))].sort(
    (a, b) => a - b,
  );
}

function drawn(plan: PlanSpecification): string {
  return planSvg(plan.geometry, {
    title: plan.name,
    subtitle: plan.typeLabel,
    widthM: plan.footprint.lengthM,
    depthM: plan.footprint.widthM,
    totalAreaM2: plan.floorAreaM2,
    units: "metric",
  } as Parameters<typeof planSvg>[1]);
}

function expectedStoreys(programme: BuildingTypeProgramme): number {
  if (programme.storeys) return programme.storeys;
  // A penthouse is one floor of a taller block; its plan is that floor.
  if (/penthouse/i.test(programme.key)) return 1;
  // House types that stand on two floors by convention (a detached family
  // house or a mansion is a two-storey home), and any brief that says so.
  // "Terrace" counts only in the key: a bar may have an outdoor terrace.
  return MULTI.test(`${programme.label} ${programme.description}`) ||
    /duplex|detached|mansion|maisonette|townhouse|terrace|semi/i.test(
      programme.key,
    )
    ? 2
    : 1;
}

const multiStorey = BUILDING_TYPE_CATALOGUE.filter(
  (programme) => expectedStoreys(programme) > 1,
);

describe("multi-storey plans draw every floor", () => {
  it("finds the multi-storey types in the catalogue", () => {
    const keys = multiStorey.map((p) => p.key);
    expect(keys.length).toBeGreaterThan(5);
    expect(keys).toEqual(
      expect.arrayContaining([
        "4br-terrace",
        "4br-townhouse",
        "mixed-use-block",
      ]),
    );
  });

  it("declares three storeys for the terrace and townhouse and two for the mixed-use block", () => {
    const find = (key: string) =>
      BUILDING_TYPE_CATALOGUE.find((p) => p.key === key)?.storeys;
    expect(find("4br-terrace")).toBe(3);
    expect(find("4br-townhouse")).toBe(3);
    expect(find("mixed-use-block")).toBe(2);
  });

  for (const programme of multiStorey) {
    describe(programme.key, () => {
      const storeys = expectedStoreys(programme);
      for (const market of MARKETS) {
        const plans = buildPlanSpecifications(programme, market);

        it(`${market}: offers every tier and variant`, () => {
          expect(plans.length).toBe(6);
        });

        for (const plan of plans) {
          const tag = `${market} ${plan.tier} ${plan.variant}`;

          it(`${tag}: lays out ${storeys} floors, each with rooms`, () => {
            expect(plan.storeys).toBe(storeys);
            expect(floorsOf(plan)).toEqual(
              Array.from({ length: storeys }, (_, i) => i),
            );
            for (let floor = 0; floor < storeys; floor += 1) {
              const rooms = plan.geometry.placed.filter(
                (r) => (r.floor ?? 0) === floor,
              );
              expect(rooms.length).toBeGreaterThan(1);
            }
            // The schedule and the drawing describe the same rooms.
            expect(plan.rooms.length).toBe(plan.geometry.placed.length);
          });

          it(`${tag}: draws one titled panel per floor`, () => {
            const svg = drawn(plan);
            for (let floor = 0; floor < storeys; floor += 1)
              expect(svg).toContain(FLOOR_TITLES[floor]);
            for (let floor = storeys; floor < FLOOR_TITLES.length; floor += 1)
              expect(svg).not.toContain(FLOOR_TITLES[floor]);
          });

          it(`${tag}: stands every upper room on the floor below`, () => {
            // Most of each upper room bears on the floor beneath, and what
            // does not is a cantilever no deeper than a beam carries: 1.5 m.
            const REACH = 1.55;
            for (const r of plan.geometry.placed) {
              const floor = r.floor ?? 0;
              if (floor === 0) continue;
              const below = plan.geometry.placed.filter(
                (b) => (b.floor ?? 0) === floor - 1,
              );
              const gap = (x: number, y: number) =>
                Math.min(
                  ...below.map((b) =>
                    Math.hypot(
                      Math.max(b.x - x, 0, x - (b.x + b.w)),
                      Math.max(b.y - y, 0, y - (b.y + b.h)),
                    ),
                  ),
                );
              let total = 0;
              let borne = 0;
              for (let x = r.x + 0.05; x < r.x + r.w; x += 0.1)
                for (let y = r.y + 0.05; y < r.y + r.h; y += 0.1) {
                  total += 1;
                  const d = gap(x, y);
                  if (d === 0) borne += 1;
                  expect(
                    d,
                    `${r.room.name} overhang on floor ${floor}`,
                  ).toBeLessThan(REACH);
                }
              expect(
                borne / total,
                `${r.room.name} borne`,
              ).toBeGreaterThanOrEqual(0.5);
            }
          });

          it(`${tag}: keeps rooms on one floor from overlapping`, () => {
            const placed = plan.geometry.placed;
            for (let i = 0; i < placed.length; i += 1)
              for (let j = i + 1; j < placed.length; j += 1) {
                const a = placed[i];
                const b = placed[j];
                if ((a.floor ?? 0) !== (b.floor ?? 0)) continue;
                const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
                const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
                expect(
                  ox > 0.05 && oy > 0.05,
                  `${a.room.name} overlaps ${b.room.name}`,
                ).toBe(false);
              }
          });

          it(`${tag}: reaches every upper room from the landing by its doors`, () => {
            const placed = plan.geometry.placed;
            const pairs = doorSchedule(placed);
            for (let floor = 1; floor < storeys; floor += 1) {
              const onFloor = placed
                .map((r, i) => ({ r, i }))
                .filter(({ r }) => (r.floor ?? 0) === floor);
              const start = onFloor.find(
                ({ r }) => r.room.spaceType === "corridor",
              );
              expect(start, `landing on floor ${floor}`).toBeDefined();
              const seen = new Set([start!.i]);
              const queue = [start!.i];
              while (queue.length) {
                const at = queue.shift()!;
                for (const p of pairs) {
                  const next = p.a === at ? p.b : p.b === at ? p.a : -1;
                  if (next < 0 || seen.has(next)) continue;
                  if ((placed[next].floor ?? 0) !== floor) continue;
                  seen.add(next);
                  queue.push(next);
                }
              }
              for (const { r, i } of onFloor)
                expect(
                  seen.has(i),
                  `${r.room.name} reached on floor ${floor}`,
                ).toBe(true);
            }
          });

          it(`${tag}: keeps every floor through a rebuild after an edit`, () => {
            const rebuilt = rebuildPlan(plan, plan.rooms);
            expect(floorsOf(rebuilt)).toEqual(floorsOf(plan));
            expect(rebuilt.storeys).toBe(storeys);
            expect(drawn(rebuilt)).toContain(FLOOR_TITLES[storeys - 1]);
          });
        }
      }
    });
  }

  it("puts every bedroom of a three-storey home above the ground floor", () => {
    for (const key of ["4br-terrace", "4br-townhouse"]) {
      const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === key)!;
      for (const plan of buildPlanSpecifications(programme, "NG")) {
        const beds = plan.geometry.placed.filter(
          (r) => r.room.spaceType === "bedroom",
        );
        expect(beds.length).toBeGreaterThan(0);
        expect(beds.every((r) => (r.floor ?? 0) >= 1)).toBe(true);
        expect(beds.some((r) => r.floor === 2)).toBe(true);
      }
    }
  });

  it("keeps the shops on the ground floor and the flat above in the mixed-use block", () => {
    const programme = BUILDING_TYPE_CATALOGUE.find(
      (p) => p.key === "mixed-use-block",
    )!;
    for (const plan of buildPlanSpecifications(programme, "NG")) {
      const at = (test: RegExp) =>
        plan.geometry.placed.filter((r) => test.test(r.room.name));
      expect(at(/shop/i).length).toBeGreaterThan(0);
      expect(at(/shop/i).every((r) => (r.floor ?? 0) === 0)).toBe(true);
      const home = plan.geometry.placed.filter((r) =>
        ["bedroom", "living_room", "kitchen"].includes(r.room.spaceType),
      );
      expect(home.length).toBeGreaterThan(0);
      expect(home.every((r) => r.floor === 1)).toBe(true);
    }
  });

  it("leaves single-storey types on one floor", () => {
    for (const programme of BUILDING_TYPE_CATALOGUE.filter(
      (p) => expectedStoreys(p) === 1,
    )) {
      for (const plan of buildPlanSpecifications(programme, "NG"))
        expect(floorsOf(plan), programme.key).toEqual([0]);
    }
  });
});
