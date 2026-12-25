/**
 * Behaviour: a Monetag zone ID that Network Hub lets the admin save is one the
 * site actually serves, field by field. Network Hub refuses to save values the
 * live site would ignore; that promise only holds if both read zones the same
 * way.
 */
import { describe, it, expect } from "vitest";
import { emptyHubState, hubProblems } from "@/pages/admin/NetworkHub";
import { getMonetagAutoZoneScripts } from "@/lib/ad-network-formats";
import type { DbAdProvider } from "@/types/database";

const AUTO_FIELDS = [
  ["interstitialZoneId", "interstitial_zone_id", "Interstitial Zone ID"],
  ["popunderZoneId", "popunder_zone_id", "Popunder Zone ID"],
  ["vignetteZoneId", "vignette_zone_id", "Vignette Zone ID"],
  ["nativeZoneId", "native_banner_zone_id", "Native Banner Zone ID"],
] as const;

function served(credKey: string, zone: string): boolean {
  const provider = {
    slug: "monetag",
    is_active: true,
    credentials: { [credKey]: zone },
    settings: {},
  } as unknown as DbAdProvider;
  return getMonetagAutoZoneScripts(provider).some((s) => s.zone === zone);
}

function adminAccepts(field: (typeof AUTO_FIELDS)[number][0], zone: string): boolean {
  const state = emptyHubState();
  (state.monetag as Record<string, unknown>)[field] = zone;
  return !hubProblems(state, []).some((p) => p.startsWith("Monetag:"));
}

describe("Monetag site-wide zone IDs: what admin saves is what the site serves", () => {
  for (const [field, credKey, label] of AUTO_FIELDS) {
    it.each(["123", "12345678901", "123456789012"])(
      `${label}: "%s" is refused, because the site would not serve it`,
      (zone) => {
        expect(served(credKey, zone)).toBe(false);
        expect(adminAccepts(field, zone)).toBe(false);
      },
    );

    it.each(["1234", "11712895", "1234567890"])(
      `${label}: "%s" is accepted and served`,
      (zone) => {
        expect(served(credKey, zone)).toBe(true);
        expect(adminAccepts(field, zone)).toBe(true);
      },
    );
  }

  it("the refusal names the field and the digits the site accepts", () => {
    const state = emptyHubState();
    state.monetag.vignetteZoneId = "123";
    expect(hubProblems(state, []).join("\n")).toMatch(
      /Monetag: Vignette Zone ID "123" must be a number \(4 to 10 digits\)/,
    );
  });
});
