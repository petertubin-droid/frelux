/**
 * Hero content hook, reads the homepage hero copy from
 * site_settings (CMS-managed) with module-level caching.
 *
 * Falls back to hardcoded defaults if the DB row is missing
 * or any fields are NULL, so the homepage always renders.
 *
 * The default copy is the client-approved permanent version. It may only
 * change when the owner supplies the new wording: the 2026-12-03 revision
 * below is the owner's own SEO positioning copy, applied verbatim except for
 * two figures corrected against the codebase (105+ tools -> 100+, which is the
 * catalogue's real route count; "Shoring" -> "Props", because the product
 * prices steel props and formwork, not a shoring design engine).
 *
 * 2026-12-11, owner-authorised: the count moved from 100+ to 110+ so the hero
 * agrees with the page title ("110+ Free Construction Calculators") and with
 * CONSTRUCTION_TOOLS, which then held 110 routes. The owner was shown the
 * conflict and replied "Change it I give you the authority". Nothing else in
 * the copy was touched; the 30+ markets and the eleven Pro design sheets still
 * stand.
 *
 * 2026-12-13: the catalogue reached 113 routes (the swimming pool, lift traffic
 * and soil bearing tools), so the figure is stated at 114+ here and in the call
 * to action. The rule the 2026-12-11 change established is that this number is
 * the registry's number, and useHeroContent.test.ts holds it to that. The figure
 * and the curated dictionaries' keys move together: the twelve translated hero
 * strings are keyed by this English sentence, so a count change here means the
 * same rename there, or those languages fall back to English.
 * It must NOT be rewritten, paraphrased, or "optimized" by any AI or
 * automated process (see Hero.tsx comment block).
 */

import { useEffect, useState } from "react";
import { TOOLS_SHIPPED } from "@/config/tool-count";
import { isSupabaseConfigured, getSupabase } from "./supabase-lazy";

export interface HeroContent {
  headline: string;
  subheadline: string;
  ctaPrimaryLabel: string;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: string;
  ctaSecondaryHref: string;
}

/** Hardcoded fallback. Updated 2026-12-03 with the owner-supplied SEO
 * positioning copy (matches the live site_settings row). */
export const DEFAULT_HERO_CONTENT: HeroContent = {
  headline:
    "Calculate Exact Construction Materials, Props & Building Costs in Seconds",
  subheadline: `FRELUXTOOLS is an all-in-one construction estimation and site management platform with ${TOOLS_SHIPPED}+ engineering, structural, MEP and finishing calculators calibrated to real market sizes in 30+ countries, including Nigeria. From foundation concrete and reinforcement to steel props, scaffolding, POP ceilings and AI photo material counting, build accurate Bills of Quantities, compare live local prices, and track actual site spending. Free to use with no sign-up; the eleven heaviest design sheets unlock on Pro.`,
  ctaPrimaryLabel: `Explore All ${TOOLS_SHIPPED}+ Calculators`,
  ctaPrimaryHref: "/construction-tools",
  ctaSecondaryLabel: "Start a Full Building BOQ",
  ctaSecondaryHref: "/boq-generator",
};

let cachedContent: HeroContent | null = null;

export function useHeroContent() {
  const [content, setContent] = useState<HeroContent>(
    cachedContent ?? DEFAULT_HERO_CONTENT,
  );
  const [loaded, setLoaded] = useState<boolean>(!!cachedContent);

  useEffect(() => {
    let active = true;
    if (cachedContent) {
      setContent(cachedContent);
      setLoaded(true);
      return;
    }

    if (!isSupabaseConfigured) {
      setLoaded(true);
      return;
    }

    getSupabase()
      .then((supabase) =>
        supabase
          .from("site_settings")
          .select(
            "hero_headline, hero_subheadline, hero_cta_primary_label, hero_cta_primary_href, hero_cta_secondary_label, hero_cta_secondary_href",
          )
          .limit(1)
          .maybeSingle(),
      )
      .then(({ data }) => {
        if (!active) return;
        if (!data) {
          setLoaded(true);
          return;
        }

        // A blank CMS field (an admin cleared the box, or a whitespace-only
        // value) falls back to the approved default, the same as NULL, so the
        // hero never shows an empty headline or a button with no label.
        const pick = (value: string | null | undefined, fallback: string) =>
          typeof value === "string" && value.trim() ? value : fallback;
        const resolved: HeroContent = {
          headline: pick(data.hero_headline, DEFAULT_HERO_CONTENT.headline),
          subheadline: pick(
            data.hero_subheadline,
            DEFAULT_HERO_CONTENT.subheadline,
          ),
          ctaPrimaryLabel: pick(
            data.hero_cta_primary_label,
            DEFAULT_HERO_CONTENT.ctaPrimaryLabel,
          ),
          ctaPrimaryHref: pick(
            data.hero_cta_primary_href,
            DEFAULT_HERO_CONTENT.ctaPrimaryHref,
          ),
          ctaSecondaryLabel: pick(
            data.hero_cta_secondary_label,
            DEFAULT_HERO_CONTENT.ctaSecondaryLabel,
          ),
          ctaSecondaryHref: pick(
            data.hero_cta_secondary_href,
            DEFAULT_HERO_CONTENT.ctaSecondaryHref,
          ),
        };

        cachedContent = resolved;
        setContent(resolved);
        setLoaded(true);
      })
      .catch(() => {
        // The hero fades in only once loaded. A failed read (offline, the
        // Supabase chunk failing to load, a network error) used to leave it
        // at opacity 0 for good: an invisible headline and buttons. Show the
        // approved default copy instead.
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { content, loaded };
}

/** Force a re-fetch after admin saves (clears the module cache). */
export function invalidateHeroContentCache() {
  cachedContent = null;
}
