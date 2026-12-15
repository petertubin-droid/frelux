import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_MIX_PRESET,
  INPUT_GUIDANCE,
  MIX_PRESETS,
  mixPresetForParts,
  mixProblem,
  type GuidanceKey,
} from "./input-guidance";

/**
 * The guidance is copy, so it is easy to let it rot: a key with no example, a
 * typical value that is not a number, a price smuggled into an explanation.
 * These tests hold the registry to the same rules as the rest of the site.
 */

const entries = Object.entries(INPUT_GUIDANCE) as [
  GuidanceKey,
  (typeof INPUT_GUIDANCE)[GuidanceKey],
][];

describe("input guidance registry", () => {
  it("keys every entry by its own key", () => {
    for (const [key, entry] of entries) {
      expect(entry.key, key).toBe(key);
    }
  });

  it("explains every field and shows an example", () => {
    for (const [key, entry] of entries) {
      expect(entry.label.trim().length, `${key} label`).toBeGreaterThan(2);
      expect(entry.what.trim().length, `${key} what`).toBeGreaterThan(30);
      expect(entry.example.trim().length, `${key} example`).toBeGreaterThan(10);
    }
  });

  it("gives a numeric typical value wherever one is offered", () => {
    for (const [key, entry] of entries) {
      if (entry.typical === undefined) continue;
      // A select's typical value is one of its options, not a measurement.
      if (entry.typicalKind === "choice") {
        expect(Number.isNaN(Number(entry.typical)), entry.key).toBe(true);
        continue;
      }
      const n = Number(entry.typical);
      expect(Number.isFinite(n), `${key} typical "${entry.typical}"`).toBe(
        true,
      );
      expect(n, key).toBeGreaterThan(0);
    }
  });

  it("never quotes a price or a tax rate", () => {
    for (const [key, entry] of entries) {
      const text = `${entry.what} ${entry.example} ${entry.why ?? ""}`;
      expect(text, key).not.toMatch(/[₦$£€]\s?\d/);
      expect(text, key).not.toMatch(/\b\d+\s?%\s?(vat|tax|gst)\b/i);
    }
  });

  it("never presents a typical value as a design", () => {
    for (const [key, entry] of entries) {
      const text = `${entry.what} ${entry.why ?? ""}`;
      expect(text, key).not.toMatch(/designed to|engineer approved/i);
    }
  });
});

describe("mix presets", () => {
  it("writes the ratio its parts describe", () => {
    for (const preset of MIX_PRESETS) {
      expect(preset.parts).toHaveLength(3);
      const [c, s, a] = preset.parts.map(Number);
      expect(c).toBeGreaterThan(0);
      // 1 : 2 : 4 written out, whatever the leading figure is.
      const written = preset.ratio.replace(/\s/g, "");
      expect(written).toBe(`${c}:${s}:${a}`);
    }
  });

  it("has a default that is actually in the list", () => {
    expect(MIX_PRESETS.some((p) => p.key === DEFAULT_MIX_PRESET)).toBe(true);
  });

  it("recognises a mix by proportion, not by exact figures", () => {
    expect(mixPresetForParts("1", "2", "4")?.key).toBe("1:2:4");
    expect(mixPresetForParts("2", "4", "8")?.key).toBe("1:2:4");
    expect(mixPresetForParts("1", "1.5", "3")?.key).toBe("1:1.5:3");
    expect(mixPresetForParts("1", "2", "5")).toBeUndefined();
    expect(mixPresetForParts("", "2", "4")).toBeUndefined();
    expect(mixPresetForParts("0", "2", "4")).toBeUndefined();
  });

  it("names a typo as a typo instead of calculating from it", () => {
    expect(mixProblem("1", "2", "4")).toBeNull();
    expect(mixProblem("", "2", "4")).toMatch(/three positive parts/i);
    expect(mixProblem("1", "0", "4")).toMatch(/three positive parts/i);
    expect(mixProblem("1", "2", "40")).toMatch(/typo/i);
  });
});

/**
 * Release gate for the input helper rollout.
 *
 * Every calculator that renders a raw input should explain it. The backlog is a
 * declared number rather than a silent allowance: it shrinks as pages are
 * converted and it cannot grow, so a new calculator cannot ship without a
 * helper, and an old one cannot lose the one it has.
 */
/**
 * The audit counts every page that asks for a number, not only the pages built
 * on the shared specialty fields. That is a bigger population than the first
 * pass measured (it looked for one CSS class), so this number went up when the
 * audit got honest. It only falls from here.
 */
const UNGUIDED_PAGE_BACKLOG = 73;

describe("input guidance coverage", () => {
  const report = JSON.parse(
    execFileSync(
      process.execPath,
      ["scripts/audit-input-guidance.mjs", "--json"],
      { encoding: "utf8" },
    ),
  ) as { guided: string[]; unguided: string[] };

  it("never leaves more calculator pages unexplained than the declared backlog", () => {
    expect(report.unguided.length).toBeLessThanOrEqual(UNGUIDED_PAGE_BACKLOG);
  });

  it("keeps the pages already converted", () => {
    for (const page of [
      "StructuralCalculator.tsx",
      "ParapetFasciaCalculator.tsx",
      "RetainingWallEstimator.tsx",
      "SoffitGutterEstimator.tsx",
      "SteelBeamEstimator.tsx",
      "ConduitWiringEstimator.tsx",
      "PlanStudio.tsx",
      "RenovationEstimator.tsx",
      "CostEstimator.tsx",
      "ScreedingCostEstimator.tsx",
      "PopCeilingCalculator.tsx",
      "PopCeilingCostEstimator.tsx",
      "FoundationCalculator.tsx",
      "TileCalculator.tsx",
      "TileCostEstimator.tsx",
      "PaintCalculator.tsx",
      "WallpaperCalculator.tsx",
      "BuildToRoofEstimator.tsx",
    ]) {
      expect(report.guided, page).toContain(page);
    }
  });
});
