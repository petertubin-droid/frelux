/**
 * Behaviour: every provider setting the ad runtime reads is one an admin can
 * actually set in Admin -> Ads, under the same key, of the right kind.
 *
 * A key the runtime reads but the admin form never offers is a format that can
 * only be switched on by editing the database by hand; a renamed key silently
 * turns a configured zone off.
 */
import { describe, it, expect } from "vitest";
import { getProviderSchema } from "@/lib/ad-providers";
import { ADSTERRA_FORMATS, MONETAG_AUTO_ZONES } from "@/lib/ad-network-formats";

function fields(slug: string) {
  const schema = getProviderSchema(slug);
  expect(schema, `${slug} schema`).not.toBeNull();
  return {
    credentials: new Map(schema!.credential_fields.map((f) => [f.key, f])),
    settings: new Map(schema!.setting_fields.map((f) => [f.key, f])),
  };
}

describe("AdSense fields the site-wide tag reads", () => {
  const { credentials, settings } = fields("google_adsense");

  it("publisher ID is a required credential", () => {
    expect(credentials.get("publisher_id")?.required).toBe(true);
  });

  it.each(["auto_ads", "anchor_ads", "vignette_ads", "interstitial_ads"])(
    "page-level switch %s is an on/off setting",
    (key) => {
      expect(settings.get(key)?.type).toBe("boolean");
    },
  );
});

describe("Monetag zones the layout injects", () => {
  const { credentials } = fields("monetag");

  it.each(MONETAG_AUTO_ZONES.map((z) => [z.format, z.credentialKey]))(
    "%s zone is configurable as %s",
    (_format, key) => {
      expect(credentials.has(key)).toBe(true);
    },
  );

  it("the site-wide SDK address is configurable", () => {
    expect(credentials.has("sdk_url")).toBe(true);
  });

  it("the zone placeholder is a value the runtime accepts", () => {
    for (const z of MONETAG_AUTO_ZONES) {
      const placeholder = credentials.get(z.credentialKey)?.placeholder ?? "";
      if (placeholder) expect(placeholder).toMatch(/^\d{4,10}$/);
    }
  });
});

describe("Adsterra formats the layout injects", () => {
  const { credentials, settings } = fields("adsterra");

  it.each(ADSTERRA_FORMATS.map((f) => [f.format, f.credentialKey]))(
    "%s is configurable as %s",
    (_format, key) => {
      expect(credentials.has(key)).toBe(true);
    },
  );

  it("native banner key and serve domain are configurable", () => {
    expect(credentials.has("native_banner_key")).toBe(true);
    expect(credentials.has("serve_domain")).toBe(true);
  });

  // Layout renders the Adsterra native banner site-wide only when
  // settings.native_banner_sitewide === true; the admin form offers that switch,
  // off by default, so it is never on for an account that did not choose it.
  it("site-wide native banner switch is an on/off setting, off by default", () => {
    const f = settings.get("native_banner_sitewide");
    expect(f?.type).toBe("boolean");
    expect(f?.default).toBe(false);
  });
});
