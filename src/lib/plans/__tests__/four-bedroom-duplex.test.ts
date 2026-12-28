/**
 * The 4 bedroom duplex row on the homepage cost table leads to its own page.
 * The page is only an answer if it is a real 4 bedroom duplex: four bedrooms
 * over two floors, six priced plans, and bigger than the 3 bedroom duplex
 * beside it in the table.
 */
import { describe, expect, it } from "vitest";

import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import {
  buildingTypeProgrammeSummary,
  buildingTypeSlugs,
  findBuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";
import { getBuildingPresets } from "@/lib/measurement/building-presets";
import { RESEARCHED_PROGRAMMES } from "@/lib/plans/researched-programmes";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { buildingTypeRoutes } from "../../../../scripts/generated/building-types.mjs";

const bedrooms = (rooms: Array<{ spaceType: string; quantity?: number }>) =>
  rooms
    .filter((room) => room.spaceType === "bedroom")
    .reduce((total, room) => total + (room.quantity ?? 1), 0);

describe("4 bedroom duplex page", () => {
  it("is a building type with its own slug and a cost title", () => {
    expect(buildingTypeSlugs()).toContain("4br-duplex");
    const type = findBuildingTypeProgramme("4br-duplex")!;
    expect(type.bedrooms).toBe(4);
    expect(bedrooms(type.rooms)).toBe(4);
    expect(type.rooms.some((room) => room.spaceType === "staircase")).toBe(true);
    expect(buildingTypeProgrammeSummary("4br-duplex")!.title).toBe(
      "Cost of Building a 4 Bedroom Duplex: Plans & Stage Costs",
    );
  });

  it("carries a researched four bedroom schedule, larger than the 3 bedroom one", () => {
    const area = (key: string) =>
      RESEARCHED_PROGRAMMES[key].rooms.reduce(
        (total, room) => total + room.l * room.w * (room.quantity ?? 1),
        0,
      );
    expect(bedrooms(RESEARCHED_PROGRAMMES["4br-duplex"].rooms)).toBe(4);
    expect(area("4br-duplex")).toBeGreaterThan(area("3br-duplex"));
  });

  // The gallery test (plan-gallery-floors) checks every card draws both floors.
  it("lists six plans, each a four bedroom house", () => {
    const plans = buildPlanSpecifications(findBuildingTypeProgramme("4br-duplex")!, "NG");
    expect(plans).toHaveLength(6);
    for (const plan of plans) {
      expect(bedrooms(plan.rooms), plan.id).toBe(4);
    }
  });

  it("is prerendered so crawlers reach the page", () => {
    const paths = (buildingTypeRoutes as Array<{ path: string }>).map((route) => route.path);
    expect(paths.some((path) => path.replace(/\/$/, "") === "/building-types/4br-duplex")).toBe(true);
  });

  it("does not add a second 4 bedroom duplex to a market that already builds one", () => {
    const duplexes = getBuildingPresets("NG").filter(
      (preset) => preset.bedrooms === 4 && /duplex/i.test(preset.label),
    );
    expect(duplexes.map((preset) => preset.id)).toEqual(["wa-4br-duplex"]);
  });

  it("is where the homepage row now points", () => {
    const row = buildBuildingCostTable("NG").rows.find((entry) => entry.key === "4br-duplex")!;
    expect(row.pagePath).toBe("/building-types/4br-duplex/");
  });
});
