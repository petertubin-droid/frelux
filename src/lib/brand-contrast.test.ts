import { describe, it, expect } from "vitest";
import {
  AA_NORMAL_TEXT,
  LIGHT_BACKGROUND,
  LIGHT_TINT_ALPHA,
  accessiblePrimary,
  blend,
  brandTokenCss,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  lightThemeContrasts,
  rgbToHsl,
} from "@/lib/brand-contrast";

const rgb = (hex: string) => hexToRgb(hex)!;

describe("contrast maths (checked by hand against WCAG 2.2)", () => {
  it("black on white is 21:1 and white on white is 1:1", () => {
    expect(contrastRatio(rgb("#000000"), rgb("#ffffff"))).toBeCloseTo(21, 5);
    expect(contrastRatio(rgb("#ffffff"), rgb("#ffffff"))).toBeCloseTo(1, 5);
  });

  it("#777777 on white is 4.48:1, just under AA", () => {
    expect(contrastRatio(rgb("#777777"), rgb("#ffffff"))).toBeCloseTo(4.48, 2);
  });

  it("matches the live audit: footer caption #79787B on #0B0B14 is 4.46:1", () => {
    // What the browser painted for text-white/45 once the footer's overlay
    // is composited; a plain 45% blend over #0B0B14 would sit right at 4.5.
    const ratio = contrastRatio(rgb("#79787b"), rgb("#0b0b14"));
    expect(ratio).toBeCloseTo(4.46, 2);
    expect(ratio).toBeLessThan(AA_NORMAL_TEXT);
  });

  it("white at 60% over the footer clears AA with room for the overlay", () => {
    const footer = rgb("#0b0b14");
    const fg = blend([255, 255, 255], footer, 0.6);
    expect(contrastRatio(fg, footer)).toBeGreaterThan(7);
  });

  it("round-trips hex through HSL", () => {
    for (const hex of ["#6d28d9", "#7057e0", "#f97316", "#22c55e"]) {
      const back = hslToRgb(rgbToHsl(rgb(hex)));
      back.forEach((v, i) => expect(Math.abs(v - rgb(hex)[i])).toBeLessThanOrEqual(1));
    }
  });
});

describe("accessiblePrimary", () => {
  it("reproduces the audit failure for the live brand purple #7057E0", () => {
    const live = lightThemeContrasts(rgb("#7057e0"));
    expect(live.textOnTint).toBeLessThan(AA_NORMAL_TEXT);
  });

  it("darkens #7057E0 just enough for every light-theme pairing to pass", () => {
    const tokens = accessiblePrimary("#7057E0")!;
    expect(tokens.adjusted).toBe(true);
    const fixed = hslToRgb(tokens.light);
    for (const [pairing, ratio] of Object.entries(lightThemeContrasts(fixed))) {
      expect(ratio, pairing).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
    // Only lightness moves: the hue and saturation the admin chose are kept.
    const original = rgbToHsl(rgb("#7057E0"));
    expect(Math.abs(tokens.light.h - original.h)).toBeLessThanOrEqual(1);
    expect(Math.abs(tokens.light.s - original.s)).toBeLessThanOrEqual(1);
    expect(tokens.light.l).toBeLessThan(original.l);
    // ...and not further than needed (one step lighter would fail).
    const lighter = hslToRgb({ ...tokens.light, l: tokens.light.l + 1 });
    expect(lightThemeContrasts(lighter).textOnTint).toBeLessThan(
      AA_NORMAL_TEXT + 0.1,
    );
  });

  it("leaves the FRELUX default purple #6D28D9 unchanged", () => {
    const tokens = accessiblePrimary("#6D28D9")!;
    expect(tokens.adjusted).toBe(false);
    expect(hslToRgb(tokens.light)).toEqual(rgb("#6d28d9"));
  });

  it.each(["#F97316", "#FACC15", "#22C55E", "#38BDF8", "#EC4899"])(
    "makes a light admin colour %s readable on the light theme",
    (hex) => {
      const tokens = accessiblePrimary(hex)!;
      const ratios = lightThemeContrasts(hslToRgb(tokens.light));
      for (const [pairing, ratio] of Object.entries(ratios)) {
        expect(ratio, `${hex} ${pairing}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
      }
    },
  );

  it("keeps the admin's colour as-is for the dark theme", () => {
    const tokens = accessiblePrimary("#7057E0")!;
    expect(hslToRgb(tokens.dark)).toEqual(rgb("#7057e0"));
  });

  it("returns null for a colour it cannot read", () => {
    expect(accessiblePrimary("purple")).toBeNull();
    expect(accessiblePrimary("#12345")).toBeNull();
  });

  it("reads tints the way Tailwind paints bg-primary/10", () => {
    const tint = blend(rgb("#7057e0"), rgb(LIGHT_BACKGROUND), LIGHT_TINT_ALPHA);
    // 10% purple over warm paper is a faint lilac, darker than the paper.
    expect(contrastRatio(tint, rgb(LIGHT_BACKGROUND))).toBeGreaterThan(1);
  });
});

describe("brandTokenCss", () => {
  it("writes separate light and dark rules and never overrides high-contrast mode", () => {
    const css = brandTokenCss("#7057E0")!;
    expect(css).toContain(":root:not(.accessibility-mode){--primary:");
    expect(css).toContain(":root.dark:not(.accessibility-mode){--primary:");
    expect(css).toMatch(/--ring:/);
    const light = /:root:not\(\.accessibility-mode\)\{--primary:([^;]+);/.exec(css)![1];
    const dark = /:root\.dark:not\(\.accessibility-mode\)\{--primary:([^;]+);/.exec(css)![1];
    expect(light).not.toBe(dark);
  });

  it("returns null for an unreadable colour", () => {
    expect(brandTokenCss("not-a-colour")).toBeNull();
  });
});
