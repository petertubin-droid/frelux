-- =========================================================
-- HERO COPY: OWNER-SUPPLIED SEO POSITIONING (2026-12-03)
--
-- The live site_settings row still carried the 2026-10 Nigerian-only hero
-- ("Nigerian-focused construction and finishing calculators") while the
-- product prices 32 markets and the catalogue holds 100 calculators. The
-- owner supplied replacement positioning copy on 2026-12-03; applied here
-- with two figures corrected against the codebase:
--   * 105+ tools -> 100+: the catalogue has exactly 100 routes
--     (src/config/construction-tools.ts), so 105 would be an overstatement.
--   * "Shoring" -> "Props": the product prices steel props and formwork in the
--     build-to-roof engine; there is no shoring design engine.
-- CTA labels keep the owner's wording; the BOQ CTA drops the "43 templates"
-- figure because the public template library holds 87, not 43.
-- =========================================================

SELECT set_config(
  'app.governance_rationale',
  'Owner-supplied homepage hero positioning copy (2026-12-03), replacing the stale Nigeria-only hero with the platform-wide SEO copy.',
  false
);

UPDATE public.site_settings
SET hero_headline = 'Calculate Exact Construction Materials, Props & Building Costs in Seconds',
    hero_subheadline = 'FRELUXTOOLS is an all-in-one construction estimation and site management platform with 100+ engineering, structural, MEP and finishing calculators calibrated to real market sizes in 30+ countries, including Nigeria. From foundation concrete and reinforcement to steel props, scaffolding, POP ceilings and AI photo material counting, build accurate Bills of Quantities, compare live local prices, and track actual site spending. Free, with no sign-up required.',
    hero_cta_primary_label = 'Explore All 100+ Calculators',
    hero_cta_primary_href = '/construction-tools',
    hero_cta_secondary_label = 'Start a Full Building BOQ',
    hero_cta_secondary_href = '/boq-generator',
    updated_at = now();
