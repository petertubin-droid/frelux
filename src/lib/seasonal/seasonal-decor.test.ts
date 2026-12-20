import { describe, expect, it } from "vitest";
import {
  DEFAULT_SEASONAL_DECOR,
  MAX_PARTICLES,
  SEASONAL_PRESETS,
  applySeasonalPreset,
  isSeasonActive,
  isSnowySeason,
  isValidMonthDay,
  isWithinSeasonWindow,
  normalizeSeasonalDecor,
  particleCountFor,
  resolveSeasonalDecor,
  sanitizeGreeting,
  type SeasonalDecorConfig,
  type VisitorEnvironment,
} from "./seasonal-decor";

const calm: VisitorEnvironment = {
  reducedMotion: false,
  smallScreen: false,
  saveData: false,
  dismissed: false,
};
const christmas: SeasonalDecorConfig = {
  ...normalizeSeasonalDecor(null),
  ...SEASONAL_PRESETS.christmas,
  enabled: true,
};
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe("normalizeSeasonalDecor", () => {
  it("returns decorations off for empty, null, arrays and strings", () => {
    for (const raw of [null, undefined, "x", 3, [], {}]) {
      const c = normalizeSeasonalDecor(raw);
      expect(c.enabled).toBe(false);
      expect(c).toEqual({ ...DEFAULT_SEASONAL_DECOR, enabled: false });
    }
  });

  it("drops unknown values and keeps known ones", () => {
    const c = normalizeSeasonalDecor({
      enabled: true,
      theme: "pirate",
      accessory: "holly",
      wordmark: "<script>",
      animation: "spin-forever",
      particles: "snow",
      density: "blizzard",
      scope: "page",
      schedule: { mode: "dates", start: "13-40", end: "01-06" },
      extra: "ignored",
    });
    expect(c.enabled).toBe(true);
    expect(c.theme).toBe("christmas");
    expect(c.accessory).toBe("holly");
    expect(c.wordmark).toBe("none");
    expect(c.animation).toBe("sway");
    expect(c.density).toBe("light");
    expect(c.scope).toBe("page");
    expect(c.schedule).toEqual({ mode: "dates", start: "12-01", end: "01-06" });
    expect("extra" in c).toBe(false);
  });

  it("only treats literal true as enabled", () => {
    expect(normalizeSeasonalDecor({ enabled: "true" }).enabled).toBe(false);
    expect(normalizeSeasonalDecor({ enabled: 1 }).enabled).toBe(false);
  });

  it("defaults visitor dismiss to allowed", () => {
    expect(normalizeSeasonalDecor({}).allowVisitorDismiss).toBe(true);
    expect(
      normalizeSeasonalDecor({ allowVisitorDismiss: false })
        .allowVisitorDismiss,
    ).toBe(false);
  });
});

describe("greeting and dates", () => {
  it("strips markup characters, control characters and caps length", () => {
    expect(sanitizeGreeting("  Merry <b>Christmas</b>\n ")).toBe(
      "Merry bChristmas/b",
    );
    expect(sanitizeGreeting("x".repeat(100))).toHaveLength(40);
    expect(sanitizeGreeting(42)).toBe("");
  });

  it("validates month-days including leap day", () => {
    expect(isValidMonthDay("12-25")).toBe(true);
    expect(isValidMonthDay("02-29")).toBe(true);
    expect(isValidMonthDay("02-30")).toBe(false);
    expect(isValidMonthDay("04-31")).toBe(false);
    expect(isValidMonthDay("1-6")).toBe(false);
    expect(isValidMonthDay("00-10")).toBe(false);
  });

  it("spans the new year for 12-01 to 01-06, inclusive", () => {
    const s = { mode: "dates" as const, start: "12-01", end: "01-06" };
    expect(isWithinSeasonWindow(s, d(2026, 11, 30))).toBe(false);
    expect(isWithinSeasonWindow(s, d(2026, 12, 1))).toBe(true);
    expect(isWithinSeasonWindow(s, d(2026, 12, 25))).toBe(true);
    expect(isWithinSeasonWindow(s, d(2027, 1, 6))).toBe(true);
    expect(isWithinSeasonWindow(s, d(2027, 1, 7))).toBe(false);
    expect(isWithinSeasonWindow(s, d(2027, 7, 1))).toBe(false);
  });

  it("handles a same-year window and a single day", () => {
    const val = { mode: "dates" as const, start: "02-10", end: "02-15" };
    expect(isWithinSeasonWindow(val, d(2027, 2, 9))).toBe(false);
    expect(isWithinSeasonWindow(val, d(2027, 2, 14))).toBe(true);
    const one = { mode: "dates" as const, start: "10-01", end: "10-01" };
    expect(isWithinSeasonWindow(one, d(2027, 10, 1))).toBe(true);
    expect(isWithinSeasonWindow(one, d(2027, 10, 2))).toBe(false);
  });

  it("always mode ignores dates; disabled is never active", () => {
    const always = {
      ...christmas,
      schedule: { ...christmas.schedule, mode: "always" as const },
    };
    expect(isSeasonActive(always, d(2027, 7, 1))).toBe(true);
    expect(isSeasonActive({ ...always, enabled: false }, d(2026, 12, 25))).toBe(
      false,
    );
  });
});

describe("presets", () => {
  it("every preset produces a valid configuration", () => {
    for (const theme of Object.keys(
      SEASONAL_PRESETS,
    ) as (keyof typeof SEASONAL_PRESETS)[]) {
      const applied = applySeasonalPreset(normalizeSeasonalDecor(null), theme);
      expect(normalizeSeasonalDecor(applied)).toEqual(applied);
      expect(applied.density).toBe("light");
      expect(applied.scope).toBe("header");
    }
  });

  it("Christmas preset wears a Santa hat with light header snow", () => {
    const c = applySeasonalPreset(normalizeSeasonalDecor(null), "christmas");
    expect(c.accessory).toBe("santa-hat");
    expect(c.particles).toBe("snow");
    expect(c.greeting).toBe("Merry Christmas");
  });

  it("keeps the enabled switch and does not share schedule objects", () => {
    const on = { ...normalizeSeasonalDecor(null), enabled: true };
    const a = applySeasonalPreset(on, "new-year");
    expect(a.enabled).toBe(true);
    a.schedule.start = "01-01";
    expect(SEASONAL_PRESETS["new-year"].schedule.start).toBe("12-31");
  });

  it("custom keeps the current look", () => {
    const c = applySeasonalPreset(christmas, "custom");
    expect(c.accessory).toBe("santa-hat");
    expect(c.theme).toBe("custom");
  });
});

describe("resolveSeasonalDecor (visitor comfort)", () => {
  const xmas = d(2026, 12, 19);

  it("shows hat, animation and snow during the season", () => {
    const r = resolveSeasonalDecor(christmas, calm, xmas);
    expect(r.showLogoDecor).toBe(true);
    expect(r.accessory).toBe("santa-hat");
    expect(r.animation).toBe("sway");
    expect(r.particles).toBe("snow");
    expect(r.particleCount).toBe(12);
  });

  it("shows nothing outside the season", () => {
    const r = resolveSeasonalDecor(christmas, calm, d(2027, 3, 1));
    expect(r.showLogoDecor).toBe(false);
    expect(r.particleCount).toBe(0);
  });

  it("reduced motion keeps the still hat but removes animation and snow", () => {
    const r = resolveSeasonalDecor(
      christmas,
      { ...calm, reducedMotion: true },
      xmas,
    );
    expect(r.showLogoDecor).toBe(true);
    expect(r.accessory).toBe("santa-hat");
    expect(r.animation).toBe("none");
    expect(r.particles).toBe("none");
    expect(r.particleCount).toBe(0);
  });

  it("a visitor who turns decorations off gets the plain brand", () => {
    const r = resolveSeasonalDecor(
      christmas,
      { ...calm, dismissed: true },
      xmas,
    );
    expect(r.showLogoDecor).toBe(false);
    expect(r.accessory).toBe("none");
    expect(r.greeting).toBe("");
    expect(r.particleCount).toBe(0);
  });

  it("ignores a stored dismissal when the admin disallows dismissing", () => {
    const r = resolveSeasonalDecor(
      { ...christmas, allowVisitorDismiss: false },
      { ...calm, dismissed: true },
      xmas,
    );
    expect(r.showLogoDecor).toBe(true);
    expect(r.canDismiss).toBe(false);
  });

  it("caps particles and lightens them on phones and data saver", () => {
    expect(particleCountFor("heavy", "page", calm)).toBe(MAX_PARTICLES);
    expect(
      particleCountFor("heavy", "page", { smallScreen: true, saveData: false }),
    ).toBe(40);
    expect(
      particleCountFor("heavy", "page", { smallScreen: true, saveData: true }),
    ).toBe(20);
    expect(particleCountFor("medium", "header", calm)).toBe(24);
    expect(
      particleCountFor("light", "header", {
        smallScreen: true,
        saveData: true,
      }),
    ).toBe(3);
  });
});

describe("bottom navigation bar decoration", () => {
  const xmasDay = new Date(2026, 11, 25, 12);

  it("defaults on, and keeps an admin's explicit off", () => {
    expect(normalizeSeasonalDecor(null).bottomNavDecor).toBe(true);
    // Rows saved before the setting existed.
    expect(normalizeSeasonalDecor({ enabled: true }).bottomNavDecor).toBe(true);
    expect(
      normalizeSeasonalDecor({ bottomNavDecor: false }).bottomNavDecor,
    ).toBe(false);
  });

  it("a theme preset never switches the admin's bar setting", () => {
    const off = { ...christmas, bottomNavDecor: false };
    expect(applySeasonalPreset(off, "valentine").bottomNavDecor).toBe(false);
  });

  it("Christmas puts the Santa cap on the bar and a snow heap on top", () => {
    const r = resolveSeasonalDecor(christmas, calm, xmasDay);
    expect(r.navAccessory).toBe("santa-hat");
    expect(r.navSnowHeap).toBe(true);
    expect(r.motion).toBe(true);
  });

  it("only snowy looks get a heap", () => {
    const v = resolveSeasonalDecor(
      { ...christmas, ...SEASONAL_PRESETS.valentine, schedule: christmas.schedule },
      calm,
      xmasDay,
    );
    expect(v.navAccessory).toBe("heart");
    expect(v.navSnowHeap).toBe(false);
    const cap = resolveSeasonalDecor(
      { ...christmas, particles: "none", accessory: "snowcap" },
      calm,
      xmasDay,
    );
    expect(cap.navSnowHeap).toBe(true);
    expect(isSnowySeason({ particles: "confetti", accessory: "party-hat" })).toBe(
      false,
    );
  });

  it("reduced motion keeps the cap and heap but nothing moves", () => {
    const r = resolveSeasonalDecor(
      christmas,
      { ...calm, reducedMotion: true },
      xmasDay,
    );
    expect(r.navAccessory).toBe("santa-hat");
    expect(r.navSnowHeap).toBe(true);
    expect(r.motion).toBe(false);
    expect(r.particles).toBe("none");
  });

  it("disappears when dismissed, switched off, or out of season", () => {
    const dismissed = resolveSeasonalDecor(
      christmas,
      { ...calm, dismissed: true },
      xmasDay,
    );
    expect(dismissed.navAccessory).toBe("none");
    expect(dismissed.navSnowHeap).toBe(false);
    const off = resolveSeasonalDecor(
      { ...christmas, bottomNavDecor: false },
      calm,
      xmasDay,
    );
    expect(off.navAccessory).toBe("none");
    expect(off.navSnowHeap).toBe(false);
    const june = resolveSeasonalDecor(christmas, calm, new Date(2026, 5, 15));
    expect(june.navAccessory).toBe("none");
    expect(june.navSnowHeap).toBe(false);
  });
});
