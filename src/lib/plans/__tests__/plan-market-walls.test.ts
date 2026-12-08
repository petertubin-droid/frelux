import { describe, expect, it } from "vitest";

import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications, rebuildPlan } from "@/lib/plans/plan-presets";
import { planWallSpecFor } from "@/lib/plans/plan-wall-spec";
import { resolveWallMethodology } from "@/lib/engineering/wall-methodology";

const MARKETS = [
  "NG",
  "US",
  "GB",
  "CA",
  "AU",
  "DE",
  "IN",
  "GH",
  "KE",
  "ZA",
  "JP",
  "FR",
  "BR",
  "SA",
  "AE",
  "CN",
  "ID",
  "MX",
  "KR",
  "IT",
];

/**
 * A plan used to be specified as 9-inch sandcrete blockwork in every market,
 * which printed the Nigerian wall on a Canadian stud frame and a German
 * Poroton house. These tests pin the wall to the market's own verified
 * methodology, and pin the honest label a market without one gets.
 */
describe("a plan is built in the visitor's wall", () => {
  const type = findBuildingTypeProgramme("2br-bungalow")!;

  it("carries each market's own wall thickness and material", () => {
    for (const market of MARKETS) {
      const profile = resolveWallMethodology(market);
      const plan = buildPlanSpecifications(type, market).find(
        (entry) => entry.tier === "standard" && entry.variant === "A",
      )!;
      expect(plan.marketCode).toBe(market);
      const external = plan.walls.find((wall) => wall.kind === "external")!;
      const internal = plan.walls.find((wall) => wall.kind === "internal")!;
      expect(external.thicknessMm).toBe(profile.externalWall.thicknessMm);
      expect(external.material).toBe(
        profile.externalWall.unitLabel || profile.externalWall.description,
      );
      expect(internal.thicknessMm).toBe(profile.partitionWall.thicknessMm);
    }
  });

  it("never sells another market's wall", () => {
    // Sandcrete is Nigeria's and Ghana's; it is not Canada's or France's.
    for (const market of [
      "US",
      "CA",
      "DE",
      "FR",
      "GB",
      "JP",
      "BR",
      "CN",
      "KR",
    ]) {
      const plan = buildPlanSpecifications(type, market)[0];
      const material = plan.walls.map((wall) => wall.material).join(" ");
      expect(material).not.toMatch(/sandcrete/i);
    }
  });

  it("gives an unverified market a neutral label, not a Nigerian one", () => {
    const spec = planWallSpecFor("XX");
    expect(spec.external.verified).toBe(false);
    expect(spec.external.material).not.toMatch(/sandcrete|9-inch/i);
    const plan = buildPlanSpecifications(type, "XX")[0];
    const material = plan.walls.map((wall) => wall.material).join(" ");
    expect(material).not.toMatch(/sandcrete/i);
  });

  it("keeps the market when the visitor edits the plan", () => {
    const plan = buildPlanSpecifications(type, "DE")[2];
    expect(rebuildPlan(plan, plan.rooms).marketCode).toBe("DE");
  });
});
