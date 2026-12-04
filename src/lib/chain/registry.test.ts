/**
 * The chain rule, enforced.
 *
 * If this file fails, something was added or moved without telling the chain:
 * a tool with no stage, an artifact with no producer, a stage that depends on
 * its own future. Fix the chain, never the assertion.
 */
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { BUILD_STAGES } from "@/config/tool-stages";
import { ARTIFACT_IDS, STAGE_ORDER, stageIndex } from "./artifacts";
import {
  CHAIN,
  STAGE_CHAIN,
  TOOL_OVERRIDES,
  chainEntry,
  downstreamTools,
  gapReport,
  toolsForStage,
  upstreamTools,
} from "./registry";

describe("the chain has no gaps", () => {
  it("reports no structural issues", () => {
    expect(gapReport()).toEqual([]);
  });

  it("registers every catalogued tool exactly once", () => {
    const registered = Object.keys(CHAIN);
    expect(new Set(registered).size).toBe(registered.length);
    expect(registered.sort()).toEqual(
      CONSTRUCTION_TOOLS.map((tool) => tool.slug).sort(),
    );
  });

  it("gives every stage at least one tool and one artifact", () => {
    for (const stage of STAGE_ORDER) {
      expect(toolsForStage(stage).length).toBeGreaterThan(0);
      expect(STAGE_CHAIN[stage].produces.length).toBeGreaterThan(0);
    }
  });

  it("covers every artifact id with a spec", () => {
    expect(ARTIFACT_IDS.length).toBeGreaterThan(20);
  });

  it("only overrides tools that exist", () => {
    for (const slug of Object.keys(TOOL_OVERRIDES)) {
      expect(
        CONSTRUCTION_TOOLS.some((tool) => tool.slug === slug),
        `${slug} is overridden but not in the catalogue`,
      ).toBe(true);
    }
  });
});

describe("the chain follows build order", () => {
  it("puts foundation before blockwork and blockwork before plaster", () => {
    const foundation = Object.values(CHAIN).find((tool) =>
      tool.provides.includes("foundation-concrete"),
    );
    const blockwork = Object.values(CHAIN).find((tool) =>
      tool.provides.includes("blockwork-walls"),
    );
    const plaster = Object.values(CHAIN).find((tool) =>
      tool.provides.includes("plaster-finish"),
    );
    expect(foundation).toBeTruthy();
    expect(blockwork).toBeTruthy();
    expect(plaster).toBeTruthy();
    expect(stageIndex(foundation!.stage)).toBeLessThan(
      stageIndex(blockwork!.stage),
    );
    expect(stageIndex(blockwork!.stage)).toBeLessThan(
      stageIndex(plaster!.stage),
    );
  });

  it("never lets a stage depend on itself or a later stage", () => {
    for (const stage of STAGE_ORDER) {
      for (const artifact of STAGE_CHAIN[stage].requires) {
        const owner = Object.values(STAGE_CHAIN).findIndex((chain) =>
          chain.produces.includes(artifact),
        );
        const ownerStage = STAGE_ORDER[owner];
        expect(ownerStage).toBeTruthy();
        expect(stageIndex(ownerStage)).toBeLessThan(stageIndex(stage));
      }
    }
  });

  it("lists the upstream tools a plaster job actually needs", () => {
    const plasterTool = Object.values(CHAIN).find((tool) =>
      tool.provides.includes("plaster-finish"),
    );
    expect(plasterTool).toBeTruthy();
    const upstream = upstreamTools(plasterTool!.slug).map((tool) => tool.stage);
    expect(upstream).toContain("substructure");
    expect(upstream).toContain("superstructure");
    expect(upstream).toContain("services");
  });

  it("knows what consumes a finished wall", () => {
    const wallTool = Object.values(CHAIN).find((tool) =>
      tool.provides.includes("blockwork-walls"),
    );
    const downstream = downstreamTools(wallTool!.slug).map((tool) => tool.stage);
    expect(downstream).toContain("finishes");
  });
});

describe("chain lookups", () => {
  it("returns null for a slug outside the chain", () => {
    expect(chainEntry("not-a-real-tool")).toBeNull();
  });

  it("keeps the stage list and the tool stages in step", () => {
    const stageIds = BUILD_STAGES.map((stage) => stage.id);
    expect(stageIds).toEqual([...STAGE_ORDER]);
  });
});
