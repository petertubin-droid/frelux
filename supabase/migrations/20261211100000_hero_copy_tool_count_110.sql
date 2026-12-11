-- The hero subheadline said "100+ engineering, structural, MEP and finishing
-- calculators" while the page title, the tool directory and CONSTRUCTION_TOOLS
-- all say 110. One page told two stories, and the smaller number was the one a
-- crawler reads first.
--
-- The hero copy is owner-locked (see src/lib/useHeroContent.ts): it changes only
-- on the owner's word. The owner was shown the conflict on 2026-12-11 and
-- replied "Change it I give you the authority", so this migration moves the
-- count to 110+ and nothing else. The CTA label moves with it, because "Explore
-- All 100+ Calculators" would contradict the sentence above it.
--
-- 110+ is the registry's own figure: 110 routes in src/config/construction-tools.ts.

SELECT set_config(
  'app.governance_rationale',
  'Align the hero tool count with the page title and the tool registry (100+ to 110+), on the owner''s explicit authority of 2026-12-11.',
  false
);

UPDATE public.site_settings
SET hero_subheadline = replace(
      hero_subheadline,
      'with 100+ engineering, structural, MEP and finishing calculators',
      'with 110+ engineering, structural, MEP and finishing calculators'
    ),
    hero_cta_primary_label = replace(
      hero_cta_primary_label,
      'Explore All 100+ Calculators',
      'Explore All 110+ Calculators'
    ),
    updated_at = now();
