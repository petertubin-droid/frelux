/**
 * Behaviour (batch ADS-4): switching an ad slot off in Admin -> Ads stops it.
 *
 * Before: the config read fetched only active rows and then fell back to the
 * code default (always on) for the 40 built-in keys, and it also forced any
 * row for those keys back to active. Turning home_top or adsense_bottom off in
 * Admin did nothing. The real fetchAdConfig/getPlacement/shouldDisplayPlacement
 * run here; only the database client is faked.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";

const db = vi.hoisted(() => ({ placements: [] as Record<string, unknown>[] }));

vi.mock("@/lib/supabase-lazy", () => {
  const from = (table: string) => {
    if (table === "site_settings") {
      return {
        select: () => ({
          limit: () => ({
            maybeSingle: () =>
              Promise.resolve({ data: { ad_provider_mode: "auto" }, error: null }),
          }),
        }),
      };
    }
    if (table === "ad_providers_public") {
      const res = { data: [{ id: "p1", slug: "google_adsense", priority: 1, is_active: true }], error: null };
      return { select: () => ({ eq: () => ({ order: () => Promise.resolve(res) }) }) };
    }
    // ad_placements: the table holds every row; a client that asks only for
    // active ones would get them via .eq — we return all, like the real query.
    const all = () => Promise.resolve({ data: db.placements, error: null });
    return {
      select: () => {
        const p = all() as Promise<unknown> & { eq?: unknown };
        p.eq = (_c: string, v: unknown) =>
          Promise.resolve({ data: db.placements.filter((r) => r.is_active === v), error: null });
        return p;
      },
    };
  };
  return { getSupabase: () => Promise.resolve({ from }), isSupabaseConfigured: true };
});

import {
  fetchAdConfig,
  clearAdConfigCache,
  getPlacement,
  shouldDisplayPlacement,
} from "@/lib/ad-config";

const row = (key: string, is_active: boolean) => ({
  id: `row-${key}`,
  placement_key: key,
  placement_type: "banner",
  page_target: "global",
  is_active,
  provider_ids: [],
  ad_unit_ids: {},
  display_rules: { mobile: true, desktop: true, refresh_seconds: 0, min_height: 100 },
});

async function shows(key: string) {
  const { placements } = await fetchAdConfig(true);
  const p = getPlacement(key, placements);
  return Boolean(p && p.is_active && shouldDisplayPlacement(p));
}

beforeEach(() => {
  clearAdConfigCache();
  Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
});

describe("Admin slot on/off switch is obeyed (ADS-4)", () => {
  it("a built-in slot switched off in Admin stops showing", async () => {
    db.placements = [row("home_top", false)];
    expect(await shows("home_top")).toBe(false);
  });

  it("an AdSense-only slot switched off in Admin stops showing", async () => {
    db.placements = [row("adsense_bottom", false)];
    expect(await shows("adsense_bottom")).toBe(false);
  });

  it("switching it back on shows it again", async () => {
    db.placements = [row("home_top", true)];
    expect(await shows("home_top")).toBe(true);
  });

  it("a built-in slot with no database row still works out of the box", async () => {
    db.placements = [];
    expect(await shows("calculator_mid")).toBe(true);
    expect(await shows("adsense_footer")).toBe(true);
  });

  it("a slot that is off is never filled by its code default as well", async () => {
    db.placements = [row("home_top", false)];
    const { placements } = await fetchAdConfig(true);
    expect(placements.filter((p) => p.placement_key === "home_top")).toHaveLength(1);
  });

  it("the device rules still apply to a slot that is on", async () => {
    db.placements = [{ ...row("learn_sidebar", true), display_rules: { mobile: false, desktop: true } }];
    Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
    expect(await shows("learn_sidebar")).toBe(false);
  });
});
