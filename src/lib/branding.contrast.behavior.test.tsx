import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import {
  AA_NORMAL_TEXT,
  BRAND_TOKEN_STYLE_ID,
  hslToRgb,
  lightThemeContrasts,
} from "@/lib/brand-contrast";

// The live site_branding row carries the admin's brand purple.
const liveRow = {
  primary_color: "#7057E0",
  secondary_color: "#0A0A1A",
  accent_color: "#F97316",
  browser_title: "FRELUX SMART CALC",
  is_active: true,
};
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: liveRow }) }),
      }),
    }),
  }),
}));

import { BrandingProvider } from "@/lib/branding";
import { applyBrandTokens } from "@/lib/brand-contrast";

function lightPrimaryChannels(): [number, number, number] {
  const css = document.getElementById(BRAND_TOKEN_STYLE_ID)?.textContent ?? "";
  const m = /:root:not\(\.accessibility-mode\)\{--primary:(\d+) (\d+)% (\d+)%;/.exec(css);
  if (!m) throw new Error(`no light primary rule in: ${css}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

beforeEach(() => {
  document.getElementById(BRAND_TOKEN_STYLE_ID)?.remove();
  document.documentElement.removeAttribute("style");
});
afterEach(() => {
  document.getElementById(BRAND_TOKEN_STYLE_ID)?.remove();
});

describe("brand colour contrast on the live page", () => {
  it("a visitor gets a primary colour that reads at AA on every light surface", async () => {
    render(
      <BrandingProvider>
        <a className="text-primary bg-primary/10">Open the price book</a>
      </BrandingProvider>,
    );
    await waitFor(() =>
      expect(document.getElementById(BRAND_TOKEN_STYLE_ID)).not.toBeNull(),
    );
    const [h, s, l] = lightPrimaryChannels();
    const ratios = lightThemeContrasts(hslToRgb({ h, s, l }));
    for (const [pairing, ratio] of Object.entries(ratios)) {
      expect(ratio, pairing).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });

  it("no longer pins --primary inline, so theme and high-contrast rules can apply", async () => {
    document.documentElement.style.setProperty("--primary", "251 69% 61%");
    applyBrandTokens("#7057E0");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--ring")).toBe("");
    const css = document.getElementById(BRAND_TOKEN_STYLE_ID)!.textContent!;
    expect(css).not.toMatch(/(^|\n)\.accessibility-mode/);
    expect(css).toContain(":not(.accessibility-mode)");
  });

  it("reuses one style element when the admin changes the colour", () => {
    applyBrandTokens("#7057E0");
    applyBrandTokens("#F97316");
    expect(document.querySelectorAll(`#${BRAND_TOKEN_STYLE_ID}`)).toHaveLength(1);
    const [h] = lightPrimaryChannels();
    expect(h).toBeGreaterThanOrEqual(20);
    expect(h).toBeLessThanOrEqual(30); // orange, not the old purple
  });

  it("removes the rule instead of writing a broken one for an invalid colour", () => {
    applyBrandTokens("#7057E0");
    applyBrandTokens("oops");
    expect(document.getElementById(BRAND_TOKEN_STYLE_ID)).toBeNull();
  });
});
