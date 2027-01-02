/**
 * Source guards for the compulsory profile photo in the database.
 * Migration 20270102220000 was also run against a local PostgreSQL copy of
 * the Pro Connect tables (3 indexable profiles dropped out, one notice each,
 * re-run added nothing, adding an https photo made one indexable again and
 * pinged IndexNow, rollback restored the old state).
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "../../..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const up = read(
  "supabase/migrations/20270102220000_pro_profile_photo_required.sql",
);
const down = read(
  "supabase/migrations/rollback/20270102220000_pro_profile_photo_required_rollback.sql",
);
const legal = read(
  "supabase/migrations/20270102230000_legal_pro_profile_photo.sql",
);

describe("profile photo migration", () => {
  it("uses the same https rule as the app and the crawler", () => {
    expect(up).toMatch(/\^https:\/\/\[\^\[:space:\]\]\+\$/);
  });
  it("adds the photo to both the indexability check and the trigger", () => {
    expect(up).toMatch(
      /pro_profile_is_indexable[\s\S]*NOT public\.pro_profile_has_photo\(v_row\.profile_image_url\)/,
    );
    expect(up).toMatch(
      /pro_profiles_auto_seo[\s\S]*public\.pro_profile_has_photo\(NEW\.profile_image_url\)/,
    );
    expect(up).toMatch(
      /OLD\.profile_image_url IS DISTINCT FROM NEW\.profile_image_url/,
    );
  });
  it("recomputes existing profiles and sends one deduplicated notice per owner without a photo", () => {
    expect(up).toMatch(
      /UPDATE public\.pro_profiles\s+SET seo_indexable = public\.pro_profile_is_indexable\(id\)/,
    );
    expect(up).toMatch(
      /INSERT INTO public\.user_notifications[\s\S]*'pro-profile-photo-required'[\s\S]*'\/pro-connect\/dashboard#profile-photo'[\s\S]*NOT public\.pro_profile_has_photo\(p\.profile_image_url\)[\s\S]*ON CONFLICT \(user_id, dedupe_key\) DO NOTHING/,
    );
  });
  it("has a rollback that removes unread notices and the helper", () => {
    expect(down).toMatch(
      /DELETE FROM public\.user_notifications[\s\S]*pro-profile-photo-required[\s\S]*read_at IS NULL/,
    );
    expect(down).toMatch(
      /DROP FUNCTION IF EXISTS public\.pro_profile_has_photo/,
    );
  });
  it("adds the clause to the published Terms and Privacy Policy once", () => {
    expect(legal).toMatch(/slug IN \('terms', 'privacy-policy'\)/);
    expect(legal).toMatch(
      /CONTINUE WHEN position\('Profile photo requirement\.'/,
    );
  });
});
