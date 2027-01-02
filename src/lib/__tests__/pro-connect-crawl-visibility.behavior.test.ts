import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../..");
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

describe("Pro Connect automatic crawl visibility contract", () => {
  it("advertises Pro Connect directory and privacy-safe AI feeds in llms.txt without em dashes", () => {
    const llms = read("public/llms.txt");
    expect(llms).toContain("https://freluxtools.com/pro-connect/");
    expect(llms).toContain("https://freluxtools.com/pro-connect-feed.md");
    expect(llms).toContain("https://freluxtools.com/pro-connect-feed.json");
    expect(llms).toContain("https://freluxtools.com/pro-connect-feed.xml");
    const section = llms.split("## Pro Connect")[1]?.split("## Reference")[0] ?? "";
    expect(section).not.toMatch(/[—–]/);
  });

  it("unblocks /pro-connect from thin-pages and edge noindex headers", () => {
    expect(read("scripts/lib/thin-pages.mjs")).not.toContain('["/pro-connect",');
    expect(read("public/_headers")).not.toMatch(/^\/pro-connect\s*$/m);
  });

  it("proxies live Pro Connect feeds on the canonical host in netlify.toml", () => {
    const toml = read("netlify.toml");
    for (const fmt of ["json", "md", "xml"]) {
      expect(toml).toContain(`from = "/pro-connect-feed.${fmt}"`);
      expect(toml).toContain(`/functions/v1/sitemap?feed=pro&format=${fmt}`);
    }
  });

  it("filters build-time sitemap generation strictly to verified, listed, opted-in profiles", () => {
    const script = read("scripts/generate-sitemap.mjs");
    expect(script).toContain("/rest/v1/pro_profiles?");
    expect(script).toContain("verification_status=eq.verified");
    expect(script).toContain("allow_search_indexing=eq.true");
    expect(script).toContain("seo_indexable=eq.true");
  });

  it("wires database opt-out, anti-thin triggers, join-table refresh, and IndexNow pings", () => {
    const sql = read("supabase/migrations/20270102170000_pro_connect_auto_crawl_seo.sql");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS allow_search_indexing boolean NOT NULL DEFAULT true");
    expect(sql).toContain("CREATE TRIGGER trg_pro_profiles_auto_seo");
    expect(sql).toContain("CREATE TRIGGER trg_pro_profiles_notify_indexnow");
    expect(sql).toContain("CREATE TRIGGER trg_pro_svc_refresh_seo");
    expect(sql).toContain("CREATE TRIGGER trg_pro_loc_refresh_seo");
    expect(sql).toContain("marketplace_dispatch_indexnow('/pro-connect/' || NEW.slug || '/')");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.pro_profiles_notify_indexnow() FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("SET search_path = public");
    expect(sql).not.toMatch(/[—–]/);
    // Ensure description builder never references sensitive PII columns.
    expect(sql).not.toMatch(/NEW\.(phone_number|mobile_number|contact_phone|nin_number)/);
  });

  it("wires ProConnectProfile to privacy-safe schema and trailing-slash canonical URLs", () => {
    const profilePage = read("src/pages/pro-connect/ProConnectProfile.tsx");
    expect(profilePage).toContain("isProProfileIndexable(profile");
    expect(profilePage).toContain("proProfileSchema(profile");
    expect(profilePage).toContain("noIndex: profile ? !profileIndexable : false");
    expect(profilePage).toContain("/pro-connect/${profile.slug}/");
  });
});
