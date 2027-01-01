import { beforeEach, describe, expect, it } from "vitest";
import { DESIGN_STYLES } from "@/lib/plans/compound-scene";
import {
  DECORATOR_PRESETS,
  applyPresetDecoration,
  cssHexToNumber,
  decorationFinishSchedule,
  defaultDecoration,
  formatFinishScheduleText,
  hexNumberToCss,
  loadDecoration,
  resolveEffectiveDesign,
  saveDecoration,
} from "@/lib/plans/building-decorator";

beforeEach(() => {
  window.localStorage.clear();
});

describe("building-decorator", () => {
  it("keeps every existing design style and adds real-world Nigerian and global presets", () => {
    const keys = DECORATOR_PRESETS.map((preset) => preset.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const style of DESIGN_STYLES) {
      expect(keys).toContain(style.key);
    }
    for (const extra of [
      "nigerian-duplex",
      "abuja-stone-parapet",
      "savannah-bungalow",
      "coastal-white-villa",
      "neoclassical-estate",
      "industrial-loft",
    ]) {
      expect(keys).toContain(extra);
    }
    expect(DECORATOR_PRESETS.length).toBeGreaterThanOrEqual(14);
  });

  it("converts hex colors safely between numbers and CSS strings", () => {
    expect(hexNumberToCss(0xf5f5f2)).toBe("#f5f5f2");
    expect(hexNumberToCss(0x000a0f)).toBe("#000a0f");
    expect(hexNumberToCss(-5)).toBe("#000000");
    expect(hexNumberToCss(0xffffff + 10)).toBe("#ffffff");

    expect(cssHexToNumber("#f5f5f2")).toBe(0xf5f5f2);
    expect(cssHexToNumber("1F2326")).toBe(0x1f2326);
    expect(cssHexToNumber("not-a-color")).toBeNull();
    expect(cssHexToNumber("#fff")).toBeNull();
  });

  it("resolves an effective DesignStyle reflecting every overridden facade and compound finish", () => {
    const custom = {
      ...applyPresetDecoration("nigerian-duplex"),
      wallMaterial: "stone" as const,
      wallColor: 0xd8d2c7,
      accentColor: 0x3b4046,
      roofColor: 0x222529,
      frameColor: 0x4b3a2c,
      doorColor: 0x64242b,
      fenceMaterial: "brick" as const,
      fenceColor: 0xeae5dc,
      driveSurface: "interlock" as const,
      pavingColor: 0xbdb7ad,
      treeStyle: "palm" as const,
      carColor: 0x1d1f22,
    };

    const effective = resolveEffectiveDesign(custom);
    expect(effective.wallMaterial).toBe("stone");
    expect(effective.wall).toBe(0xd8d2c7);
    expect(effective.accent).toBe(0x3b4046);
    expect(effective.roof).toBe(0x222529);
    expect(effective.frame).toBe(0x4b3a2c);
    expect(effective.door).toBe(0x64242b);
    expect(effective.fenceMaterial).toBe("brick");
    expect(effective.fence).toBe(0xeae5dc);
    expect(effective.drive).toBe("interlock");
    expect(effective.paving).toBe(0xbdb7ad);
    expect(effective.tree).toBe("palm");
    expect(effective.car).toBe(0x1d1f22);
  });

  it("produces a complete finish schedule covering every exterior, roof, opening, porch, floor, site, and light element", () => {
    const decoration = applyPresetDecoration("abuja-stone-parapet");
    const lines = decorationFinishSchedule(decoration);
    const elements = lines.map((line) => line.element.toLowerCase()).join(" | ");

    for (const term of [
      "wall",
      "accent",
      "plinth",
      "column",
      "roof",
      "ridge",
      "gutter",
      "frame",
      "glazing",
      "door",
      "balustrade",
      "step",
      "floor",
      "boundary",
      "driveway",
      "light",
    ]) {
      expect(elements).toContain(term);
    }

    const text = formatFinishScheduleText(decoration);
    expect(text).toContain("Abuja stone villa");
    expect(text.split("\n").length).toBeGreaterThanOrEqual(lines.length);
  });

  it("persists decoration per plan id and recovers cleanly from malformed storage", () => {
    const planId = "plan-lagos-1";
    const chosen = {
      ...applyPresetDecoration("nigerian-duplex"),
      roofMaterial: "standing-seam" as const,
      exteriorLights: true,
    };

    saveDecoration(planId, chosen);
    const loaded = loadDecoration(planId, "modern-minimal");
    expect(loaded).toEqual(chosen);

    window.localStorage.setItem(
      "frelux:3d-decoration:broken-plan",
      "{not-valid-json",
    );
    expect(loadDecoration("broken-plan", "modern-minimal")).toEqual(
      defaultDecoration("modern-minimal"),
    );

    expect(loadDecoration(null, "modern-minimal")).toEqual(
      defaultDecoration("modern-minimal"),
    );
  });
});
