-- The 2026-12-03 hero subheadline originally ended "Free, with no sign-up
-- required", which overstates it: eleven engineering engines (PREMIUM_ENGINES)
-- show inputs, working and the first result lines free and unlock the full
-- design sheet on a paid plan. The homepage crawler copy already states that
-- split, so the hero must say the same thing or one page tells two stories.
SELECT set_config(
  'app.governance_rationale',
  'Correct the hero subheadline to state the Pro split instead of claiming every calculator is free with no sign-up.',
  false
);

UPDATE public.site_settings
SET hero_subheadline = 'FRELUXTOOLS is an all-in-one construction estimation and site management platform with 100+ engineering, structural, MEP and finishing calculators calibrated to real market sizes in 30+ countries, including Nigeria. From foundation concrete and reinforcement to steel props, scaffolding, POP ceilings and AI photo material counting, build accurate Bills of Quantities, compare live local prices, and track actual site spending. Free to use with no sign-up; the eleven heaviest design sheets unlock on Pro.',
    updated_at = now();
