/**
 * The build order is only worth having if it covers the whole catalogue and
 * cannot quietly fall out of date. These assertions fail when a tool is added
 * without a stage, when a stage names a tool that does not exist, and when a
 * stage puts a cost before the quantity it is costed from.
 */
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "./construction-tools";
import {
  BUILD_STAGES,
  PURPOSE_ORDER,
  sortByBuildStage,
  stageFor,
  stageIndexFor,
} from "./tool-stages";

const slugs = CONSTRUCTION_TOOLS.map((tool) => tool.slug);

describe("build stage order", () => {
  it("places every catalogued tool exactly once", () => {
    const placed = BUILD_STAGES.flatMap((stage) =>
      stage.tools.map((tool) => tool.slug),
    );
    expect(placed.length).toBe(slugs.length);
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual([...slugs].sort());
  });

  it("names no tool the catalogue does not have", () => {
    const unknown = BUILD_STAGES.flatMap((stage) =>
      stage.tools.map((tool) => tool.slug),
    ).filter((slug) => !slugs.includes(slug));
    expect(unknown).toEqual([]);
  });

  it("measures before it prices, and prices before it documents", () => {
    for (const stage of BUILD_STAGES) {
      const purposes = stage.tools.map((tool) =>
        PURPOSE_ORDER.indexOf(tool.purpose),
      );
      const sorted = [...purposes].sort((a, b) => a - b);
      expect(purposes).toEqual(sorted);
    }
  });

  it("keeps the ten stages in the order a building is built", () => {
    expect(BUILD_STAGES.map((stage) => stage.id)).toEqual([
      "plan",
      "site",
      "substructure",
      "superstructure",
      "envelope",
      "services",
      "finishes",
      "external",
      "handover",
      "cost",
    ]);
  });

  it("sorts a mixed list into build order without losing anything", () => {
    const shuffled = [
      ...CONSTRUCTION_TOOLS.filter((tool) => tool.category === "finishes"),
      ...CONSTRUCTION_TOOLS.filter((tool) => tool.category === "project"),
    ].reverse();
    const sorted = sortByBuildStage(shuffled);
    expect(sorted.length).toBe(shuffled.length);
    expect(new Set(sorted.map((tool) => tool.slug)).size).toBe(shuffled.length);
    const stages = sorted.map((tool) => stageIndexFor(tool.slug));
    expect(stages).toEqual([...stages].sort((a, b) => a - b));
  });

  it("puts site clearance before paint, and paint before the bill", () => {
    expect(stageIndexFor("site-clearance")).toBeLessThan(
      stageIndexFor("paint"),
    );
    expect(stageIndexFor("paint")).toBeLessThan(stageIndexFor("boq"));
    expect(stageFor("foundation-designer")?.id).toBe("substructure");
    expect(stageFor("preliminaries")?.id).toBe("cost");
  });
});
