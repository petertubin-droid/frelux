import { describe, expect, it } from "vitest";
import { findTool } from "@/config/construction-tools";
import {
  ECOSYSTEM_CARDS,
  FLAGSHIP_CARDS,
  HOME_BUILD_STAGES,
} from "@/config/home-showcase";

describe("home showcase config", () => {
  it("resolves every flagship and stage slug to a real tool", () => {
    const slugs = [
      ...FLAGSHIP_CARDS.flatMap((c) => c.links.map((l) => l.slug)),
      ...HOME_BUILD_STAGES.flatMap((s) => s.tools),
    ];
    for (const slug of slugs) {
      expect(findTool(slug), `missing tool ${slug}`).toBeTruthy();
    }
  });

  it("leads with the four flagship workflows", () => {
    expect(FLAGSHIP_CARDS.map((c) => c.id)).toEqual([
      "building",
      "photo",
      "smart",
      "prices",
    ]);
  });

  it("orders stages ground to handover, with finishes after structure and services", () => {
    expect(HOME_BUILD_STAGES.map((s) => s.id)).toEqual([
      "project",
      "structure",
      "roofing",
      "mep",
      "finishes",
      "external",
    ]);
    const structure = HOME_BUILD_STAGES.find((s) => s.id === "structure")!;
    expect(structure.tools).toEqual(
      expect.arrayContaining(["temporary-works-calculator", "scaffolding"]),
    );
  });

  it("does not list a tool in two stages", () => {
    const all = HOME_BUILD_STAGES.flatMap((s) => s.tools);
    expect(new Set(all).size).toBe(all.length);
  });

  it("links the ecosystem cards to the marketplace and Pro Connect", () => {
    expect(ECOSYSTEM_CARDS.map((c) => c.to)).toEqual([
      "/marketplace/post/",
      "/pro-connect",
    ]);
  });
});
