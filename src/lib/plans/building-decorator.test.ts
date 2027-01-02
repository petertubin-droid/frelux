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
    const elements = lines
      .map((line) => line.element.toLowerCase())
      .join(" | ");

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

describe("building-decorator hardening", () => {
  it("rebuilds a safe decoration from any malformed or stale saved value", async () => {
    const { sanitizeDecoration } =
      await import("@/lib/plans/building-decorator");
    const base = defaultDecoration("modern-minimal");
    for (const junk of [null, undefined, 42, "text", [], [1, 2], {}, true]) {
      expect(sanitizeDecoration(junk)).toEqual(base);
    }
    const stale = sanitizeDecoration({
      presetKey: "removed-preset",
      wallColor: "#ffffff",
      roofColor: -1,
      doorColor: 0x1000000,
      frameColor: 1.5,
      accentColor: Number.NaN,
      roofMaterial: "thatch",
      glassTint: 7,
      exteriorLights: "yes",
      injected: "<script>",
    });
    expect(stale).toEqual(base);
    expect(stale).not.toHaveProperty("injected");

    const partial = sanitizeDecoration({
      presetKey: "nigerian-duplex",
      wallColor: 0x123456,
      roofMaterial: "standing-seam",
      exteriorLights: false,
      treeStyle: "oak",
    });
    const lagos = defaultDecoration("nigerian-duplex");
    expect(partial).toEqual({
      ...lagos,
      wallColor: 0x123456,
      roofMaterial: "standing-seam",
      exteriorLights: false,
    });
  });

  it("loads a stale or hand-edited save without crashing or leaking bad values", () => {
    window.localStorage.setItem(
      "frelux:3d-decoration:old-plan",
      JSON.stringify({
        presetKey: "dark-luxe",
        wallColor: "white",
        roofMaterial: null,
      }),
    );
    const loaded = loadDecoration("old-plan", "modern-minimal");
    expect(loaded).toEqual(defaultDecoration("dark-luxe"));
    window.localStorage.setItem("frelux:3d-decoration:array-plan", "[]");
    expect(loadDecoration("array-plan")).toEqual(
      defaultDecoration("modern-minimal"),
    );
  });

  it("translates every schedule label and names gutter and sill finishes instead of raw codes", () => {
    const decoration = applyPresetDecoration("savannah-bungalow");
    const seen: string[] = [];
    const lines = decorationFinishSchedule(decoration, (key) => {
      seen.push(key);
      return `«${key}»`;
    });
    for (const line of lines) {
      expect(line.element.startsWith("«")).toBe(true);
    }
    expect(seen).toContain("Savannah bungalow");
    expect(seen).toContain("Clay tile");

    const plain = decorationFinishSchedule({
      ...decoration,
      gutterColor: 0x2f3337,
      sillColor: 0x8d8f91,
    });
    const gutter = plain.find((l) => l.element === "Gutters & soffits")!;
    expect(gutter.specification).toContain("Charcoal");
    const sills = plain.find((l) => l.element === "Window sills & steps")!;
    expect(sills.specification).toContain("Concrete grey");
  });

  it("copies hex codes and the visual-only note so a supplier can match colours", async () => {
    const { FINISH_SCHEDULE_NOTE } =
      await import("@/lib/plans/building-decorator");
    const text = formatFinishScheduleText(
      applyPresetDecoration("brick-traditional"),
    );
    expect(text.split("\n")[0]).toBe("Finish schedule");
    expect(text).toMatch(/Exterior walls: .+ \(#[0-9A-F]{6}\)/);
    expect(text.trim().endsWith(FINISH_SCHEDULE_NOTE)).toBe(true);
  });

  it("uses the international spelling for long-span roofing sheets", async () => {
    const { ROOF_MATERIAL_OPTIONS } =
      await import("@/lib/plans/building-decorator");
    expect(ROOF_MATERIAL_OPTIONS.map((o) => o.label)).toContain(
      "Long-span aluminium",
    );
  });

  it("has a translation for every decorator label in all 12 site languages", async () => {
    const mod = await import("@/lib/plans/building-decorator");
    const labels = new Set<string>([mod.FINISH_SCHEDULE_NOTE]);
    for (const value of Object.values(mod)) {
      if (!Array.isArray(value)) continue;
      for (const item of value as {
        label?: string;
        summary?: string;
        region?: string;
      }[]) {
        for (const text of [item.label, item.summary, item.region]) {
          if (typeof text === "string") labels.add(text);
        }
      }
    }
    for (const exteriorLights of [true, false]) {
      decorationFinishSchedule(
        { ...mod.defaultDecoration(), exteriorLights },
        (key) => {
          labels.add(key);
          return key;
        },
      );
    }
    for (const lang of [
      "es",
      "fr",
      "de",
      "pt",
      "ar",
      "hi",
      "zh",
      "ja",
      "ru",
      "id",
      "sw",
      "nl",
    ]) {
      const dict = (await import(`@/lib/i18n/locales/${lang}.json`))
        .default as Record<string, string>;
      const curated = (await import(`@/lib/i18n/curated/${lang}.json`))
        .default as Record<string, string>;
      const missing = [...labels].filter(
        (label) => !dict[label] && !curated[label],
      );
      expect({ lang, missing }).toEqual({ lang, missing: [] });
    }
  });
});
