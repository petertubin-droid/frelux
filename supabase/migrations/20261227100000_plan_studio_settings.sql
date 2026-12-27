-- =========================================================
-- Plan Studio settings (Admin > Plan Studio)
--
-- The drafting board's height, the size it opens at, autosave and the guided
-- tour were decided in code: three Tailwind class lists in
-- src/lib/plans/board-view.ts, the board size fallback in studio-helpers.ts and
-- the autosave/tutorial effects in PlanStudio.tsx. Retuning them meant a
-- deploy. They now live on the single site_settings row, read publicly through
-- site_settings_public_read and written by admins through
-- site_settings_admin_write, so the admin changes what visitors actually get.
--
-- src/lib/plans/plan-studio-settings.ts normalises what it reads: NULL or a
-- partial object means "the shipped defaults", and every height is clamped to a
-- board that can still be drawn on, so a bad row can never blank the studio.
-- =========================================================
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS plan_studio_settings jsonb DEFAULT NULL;

COMMENT ON COLUMN public.site_settings.plan_studio_settings IS
  'Plan Studio: { boardHeights: { compact|standard|tall: { phone, desktop } }, defaultBoardSize, autosaveEnabled, tutorialEnabled }. Consumed by src/lib/plans/plan-studio-settings.ts.';

ALTER TABLE public.site_settings
  DROP CONSTRAINT IF EXISTS site_settings_plan_studio_settings_object;
ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_plan_studio_settings_object
  CHECK (
    plan_studio_settings IS NULL
    OR jsonb_typeof(plan_studio_settings) = 'object'
  );
