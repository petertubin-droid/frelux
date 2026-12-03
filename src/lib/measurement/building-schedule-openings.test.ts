/**
 * Template openings: market sizes and one deduction policy.
 *
 * The audit of 3 Dec 2026 found the building template hard-coding a single
 * global opening size and deducting every opening in full, whatever trade the
 * calculator belonged to. These tests pin the two corrections:
 *
 *  - a template built for a market uses that market's standard opening sizes;
 *  - a finishing trade deducts with the shared policy from `openings.ts`, so a
 *    door is deducted identically here and in every other calculator.
 */

import { describe, expect, it } from "vitest";

import {
  STANDARD_OPENING_M,
  draftsToSchedule,
  scheduleTotals,
} from "./building-schedule";
import { tradeDeduction } from "@/lib/estimation/openings";
import type { RoomDraft } from "./building-presets";

function draft(over: Partial<RoomDraft> = {}): RoomDraft {
  return {
    id: "r1",
    spaceType: "living_room",
    label: "Living room",
    length: 5,
    width: 4,
    height: 3,
    quantity: 1,
    doors: 1,
    windows: 1,
    ...over,
  };
}

const allOpenings = (drafts: RoomDraft[], marketCode?: string) =>
  draftsToSchedule(drafts, "meters", { marketCode }).rooms.flatMap(
    (room) => room.walls?.flatMap((wall) => wall.openings ?? []) ?? [],
  );

describe("template opening sizes follow the market", () => {
  it("uses the US standard door and window for a US template", () => {
    const openings = allOpenings([draft()], "US");
    const door = openings.find((o) => o.kind === "door");
    const window = openings.find((o) => o.kind === "window");
    expect(door?.width).toBeCloseTo(0.762, 3);
    expect(door?.height).toBeCloseTo(2.032, 3);
    expect(window?.width).toBeCloseTo(1.219, 3);
  });

  it("uses the Nigerian standard door for an NG template", () => {
    const door = allOpenings([draft()], "NG").find((o) => o.kind === "door");
    expect(door?.width).toBeCloseTo(0.75, 3);
  });

  it("keeps the engine's own size when no market is given", () => {
    const door = allOpenings([draft()]).find((o) => o.kind === "door");
    expect(door?.width).toBeCloseTo(STANDARD_OPENING_M.door.width, 6);
  });
});

describe("one deduction policy", () => {
  const door = {
    category: "internal_door" as const,
    widthMm: 900,
    heightMm: 2100,
    count: 1,
  };

  it("a finishing trade deducts a door exactly as openings.ts does", () => {
    const schedule = draftsToSchedule([draft({ windows: 0 })], "meters");
    const totals = scheduleTotals(schedule, { policy: "trade" });
    expect(totals.openingsAreaM2).toBeCloseTo(
      tradeDeduction([door]).deductionM2,
      3,
    );
    // 0.9 x 2.1 is 1.89 m2, so the shared 85% rule deducts 1.607, not 1.89.
    expect(totals.openingsAreaM2).toBeLessThan(0.9 * 2.1);
  });

  it("a structural takeoff deducts the whole opening", () => {
    const schedule = draftsToSchedule([draft({ windows: 0 })], "meters");
    const totals = scheduleTotals(schedule, { policy: "structural" });
    expect(totals.openingsAreaM2).toBeCloseTo(0.9 * 2.1, 6);
  });

  it("defaults to the structural policy, so existing callers keep their numbers", () => {
    const schedule = draftsToSchedule([draft({ windows: 0 })], "meters");
    expect(scheduleTotals(schedule).openingsAreaM2).toBeCloseTo(0.9 * 2.1, 6);
  });

  it("deducts a standard window at 85%, never in full, for a finishing trade", () => {
    const schedule = draftsToSchedule([draft({ doors: 0 })], "meters");
    const totals = scheduleTotals(schedule, { policy: "trade" });
    const full = 1.2 * 1.5;
    expect(totals.openingsAreaM2).toBeCloseTo(0.85 * full, 3);
    expect(totals.openingsAreaM2).toBeLessThan(full);
  });
});
