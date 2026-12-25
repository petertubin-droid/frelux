-- Rollback for 20261225090000_site_notification_automations.sql
-- Removes the automations and the notice columns they added. Notices written
-- by automations are kept as plain notices.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'site-notification-reminders';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'site-notification-reminders unschedule skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  IF to_regclass('public.market_material_prices') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_market_price ON public.market_material_prices;
  END IF;
  IF to_regclass('public.material_price_history') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_price_history ON public.material_price_history;
  END IF;
  IF to_regclass('public.product_updates') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_product_update ON public.product_updates;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.run_site_notification_reminders(UUID, BOOLEAN);
DROP FUNCTION IF EXISTS public.site_notification_on_product_update();
DROP FUNCTION IF EXISTS public.site_notification_on_price_history();
DROP FUNCTION IF EXISTS public.site_notification_on_market_price();
DROP FUNCTION IF EXISTS public.site_notification_price_move(TEXT, TEXT, NUMERIC, NUMERIC);
DROP FUNCTION IF EXISTS public.site_notification_rule_live(public.site_notification_rules);
DROP FUNCTION IF EXISTS public.site_notification_publish(public.site_notification_rules, TEXT, JSONB, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.site_notification_pct(NUMERIC);
DROP FUNCTION IF EXISTS public.site_notification_render(TEXT, JSONB);

ALTER TABLE public.release_notices DROP CONSTRAINT IF EXISTS release_notices_rule_fk;
DROP TABLE IF EXISTS public.site_notification_price_moves;
DROP TABLE IF EXISTS public.site_notification_rules;
DROP FUNCTION IF EXISTS public.site_notification_touch();

DROP POLICY IF EXISTS release_notices_admin_manage ON public.release_notices;
DROP POLICY IF EXISTS release_notices_read_live ON public.release_notices;
-- Notices meant only for admins or members must not become public.
DELETE FROM public.release_notices WHERE audience <> 'everyone';
CREATE POLICY release_notices_read_live
  ON public.release_notices
  FOR SELECT
  TO anon, authenticated
  USING (is_active AND published_at <= now() AND expires_at > now());
REVOKE INSERT, UPDATE, DELETE ON public.release_notices FROM authenticated;

DROP INDEX IF EXISTS public.release_notices_rule_idx;
ALTER TABLE public.release_notices
  DROP CONSTRAINT IF EXISTS release_notices_audience_check,
  DROP CONSTRAINT IF EXISTS release_notices_source_check,
  DROP CONSTRAINT IF EXISTS release_notices_channel_check,
  DROP CONSTRAINT IF EXISTS release_notices_href_check,
  DROP COLUMN IF EXISTS href,
  DROP COLUMN IF EXISTS audience,
  DROP COLUMN IF EXISTS show_banner,
  DROP COLUMN IF EXISTS show_in_bell,
  DROP COLUMN IF EXISTS source,
  DROP COLUMN IF EXISTS rule_id,
  DROP COLUMN IF EXISTS created_by;
