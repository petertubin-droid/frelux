/**
 * The audience → stage structure is the rule every tool must follow. These
 * assertions fail when a tool is added without an audience, when an audience
 * loses its sub heading, or when grouping drops or duplicates a tool.
 */
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS, TOOL_AUDIENCES } from "./construction-tools";
import {
  audienceById,
  groupByAudienceAndStage,
  groupByStage,
  isToolAudienceId,
} from "./tool-audiences";
import { BUILD_STAGES, stageFor } from "./tool-stages";
import { AUDIENCES as STATIC_AUDIENCES } from "../../scripts/lib/tools-directory-content.mjs";
import { loadToolRegistry } from "../../scripts/lib/tool-registry.mjs";

describe("tool audiences", () => {
  it("has exactly the three audiences, in order", () => {
    expect(TOOL_AUDIENCES.map((a) => a.id)).toEqual([
      "builders",
      "homeowners",
      "engineers",
    ]);
    expect(TOOL_AUDIENCES.map((a) => a.label)).toEqual([
      "Builders & Contractors",
      "Home Owners",
      "Civil Engineers & QS",
    ]);
  });

  it("gives every audience an eyebrow, a sub heading and a blurb", () => {
    for (const audience of TOOL_AUDIENCES) {
      expect(audience.eyebrow).toBe(`For ${audience.label}`);
      expect(audience.subheading.trim().length).toBeGreaterThan(0);
      expect(audience.subheading).not.toBe(audience.label);
      expect(audience.blurb.trim().length).toBeGreaterThan(0);
      expect(audience.subheading).not.toMatch(/\u2014/);
    }
    const subs = TOOL_AUDIENCES.map((a) => a.subheading);
    expect(new Set(subs).size).toBe(subs.length);
  });

  it("assigns every tool to exactly one known audience and one stage", () => {
    for (const tool of CONSTRUCTION_TOOLS) {
      expect(isToolAudienceId(tool.audience), `${tool.slug} audience`).toBe(
        true,
      );
      expect(stageFor(tool.slug), `${tool.slug} stage`).not.toBeNull();
    }
  });

  it("leaves no audience empty", () => {
    for (const audience of TOOL_AUDIENCES) {
      expect(
        CONSTRUCTION_TOOLS.filter((t) => t.audience === audience.id).length,
        audience.id,
      ).toBeGreaterThan(0);
    }
  });

  it("groups the full catalogue without losing or duplicating a tool", () => {
    const groups = groupByAudienceAndStage(CONSTRUCTION_TOOLS);
    const placed = groups.flatMap((g) =>
      g.stages.flatMap((s) => s.tools.map((t) => t.slug)),
    );
    expect(placed.length).toBe(CONSTRUCTION_TOOLS.length);
    expect(new Set(placed).size).toBe(placed.length);
    for (const group of groups) {
      expect(group.count).toBe(
        group.stages.reduce((n, s) => n + s.tools.length, 0),
      );
    }
  });

  it("keeps stages inside an audience in build order", () => {
    const order = BUILD_STAGES.map((s) => s.id);
    for (const group of groupByAudienceAndStage(CONSTRUCTION_TOOLS)) {
      const ids = group.stages.map((s) => order.indexOf(s.stage.id));
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
    }
  });

  it("drops empty stages and audiences from a filtered list", () => {
    const paint = CONSTRUCTION_TOOLS.filter((t) => t.slug === "paint");
    const groups = groupByAudienceAndStage(paint);
    expect(groups).toHaveLength(1);
    expect(groups[0].audience.id).toBe("homeowners");
    expect(groups[0].stages).toHaveLength(1);
    expect(groupByStage([])).toEqual([]);
  });

  it("resolves audiences by id", () => {
    expect(audienceById("engineers")?.label).toBe("Civil Engineers & QS");
    expect(audienceById("nope")).toBeUndefined();
    expect(isToolAudienceId("pro")).toBe(false);
  });

  it("keeps the prerendered directory in step with the registry", () => {
    expect(STATIC_AUDIENCES).toEqual(
      TOOL_AUDIENCES.map(({ id, eyebrow, subheading }) => ({
        id,
        eyebrow,
        subheading,
      })),
    );
    const parsed = loadToolRegistry() as { slug: string; audience: string }[];
    const bySlug = new Map(CONSTRUCTION_TOOLS.map((t) => [t.slug, t.audience]));
    for (const tool of parsed) {
      expect(tool.audience, tool.slug).toBe(bySlug.get(tool.slug));
    }
  });
});
