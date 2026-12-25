-- =========================================================
-- Site notification automations
--
-- Admins tell visitors about updates, price changes, features and other
-- news from the admin dashboard (Admin → Site Notifications). Every notice,
-- whether written by hand or by an automation, is a row in release_notices,
-- which the site banner and the notification bell already read at runtime.
--
-- 1. release_notices gains a link, an audience (everyone / signed-in /
--    admins), banner and bell switches, a source and the rule that wrote it.
--    Readers see only live notices meant for them; admins manage every row.
-- 2. site_notification_rules: what an admin sets. Three kinds:
--      price_change     a price moves by at least threshold_pct, optionally
--                       only in some markets. At most one notice per rule per
--                       day: later moves that day update it ("4 prices…").
--      feature_release  a product update is published (optionally only some
--                       categories).
--      reminder         repeats every cadence_days from starts_at; an hourly
--                       job publishes each occurrence once.
-- 3. Triggers on market_material_prices, material_price_history and
--    product_updates call the automations. They never block the write that
--    fired them: a failure becomes a WARNING and the price still saves.
--
-- Rollback: supabase/migrations/rollback/20261225090000_site_notification_automations_rollback.sql
-- Behaviour test (local PostgreSQL only): supabase/tests/site_notifications_test.sql
-- =========================================================

-- ---------------------------------------------------------
-- 1. Notices
-- ---------------------------------------------------------
ALTER TABLE public.release_notices
  ADD COLUMN IF NOT EXISTS href TEXT,
  ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'everyone',
  ADD COLUMN IF NOT EXISTS show_banner BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_in_bell BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS rule_id UUID,
  ADD COLUMN IF NOT EXISTS created_by UUID;

ALTER TABLE public.release_notices
  DROP CONSTRAINT IF EXISTS release_notices_audience_check,
  DROP CONSTRAINT IF EXISTS release_notices_source_check,
  DROP CONSTRAINT IF EXISTS release_notices_channel_check,
  DROP CONSTRAINT IF EXISTS release_notices_href_check;
ALTER TABLE public.release_notices
  ADD CONSTRAINT release_notices_audience_check
    CHECK (audience IN ('everyone', 'signed_in', 'admins')),
  ADD CONSTRAINT release_notices_source_check
    CHECK (source IN ('manual', 'price_change', 'feature_release', 'reminder', 'test')),
  ADD CONSTRAINT release_notices_channel_check
    CHECK (show_banner OR show_in_bell),
  -- Links stay on the site: "/pricing", never "//x", "/\x" or "https://x".
  ADD CONSTRAINT release_notices_href_check
    CHECK (href IS NULL OR href ~ '^/([^/\\]|$)');

CREATE INDEX IF NOT EXISTS release_notices_rule_idx
  ON public.release_notices (rule_id, published_at DESC);

DROP POLICY IF EXISTS release_notices_read_live ON public.release_notices;
CREATE POLICY release_notices_read_live
  ON public.release_notices
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active
    AND published_at <= now()
    AND expires_at > now()
    AND (
      audience = 'everyone'
      OR (audience = 'signed_in' AND auth.uid() IS NOT NULL)
      OR (audience = 'admins' AND public.is_admin())
    )
  );

DROP POLICY IF EXISTS release_notices_admin_manage ON public.release_notices;
CREATE POLICY release_notices_admin_manage
  ON public.release_notices
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON public.release_notices TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.release_notices TO authenticated;
GRANT ALL ON public.release_notices TO service_role;

COMMENT ON TABLE public.release_notices IS
  'Site notices for the banner and the notification bell. Written by admins (Admin → Site Notifications) and by site_notification_rules.';

-- ---------------------------------------------------------
-- 2. Rules
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_notification_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('price_change', 'feature_release', 'reminder')),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  enabled BOOLEAN NOT NULL DEFAULT false,
  category TEXT NOT NULL DEFAULT 'update'
    CHECK (category IN ('update', 'price', 'feature', 'reminder', 'announcement')),
  title_template TEXT NOT NULL CHECK (char_length(btrim(title_template)) BETWEEN 1 AND 140),
  body_template TEXT NOT NULL DEFAULT '' CHECK (char_length(body_template) <= 400),
  href TEXT CHECK (href IS NULL OR href ~ '^/([^/\\]|$)'),
  audience TEXT NOT NULL DEFAULT 'everyone'
    CHECK (audience IN ('everyone', 'signed_in', 'admins')),
  show_banner BOOLEAN NOT NULL DEFAULT true,
  show_in_bell BOOLEAN NOT NULL DEFAULT true,
  lifetime_hours INTEGER NOT NULL DEFAULT 24 CHECK (lifetime_hours BETWEEN 1 AND 720),
  threshold_pct NUMERIC CHECK (threshold_pct IS NULL OR threshold_pct BETWEEN 0.1 AND 1000),
  markets TEXT[],
  update_categories TEXT[]
    CHECK (update_categories IS NULL
      OR update_categories <@ ARRAY['feature', 'improvement', 'fix', 'security']::TEXT[]),
  cadence_days INTEGER CHECK (cadence_days IS NULL OR cadence_days BETWEEN 1 AND 365),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  last_fired_at TIMESTAMPTZ,
  last_occurrence INTEGER,
  fire_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT site_notification_rules_channel CHECK (show_banner OR show_in_bell),
  CONSTRAINT site_notification_rules_window CHECK (ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT site_notification_rules_kind_fields CHECK (
    (kind <> 'price_change' OR threshold_pct IS NOT NULL)
    AND (kind <> 'reminder' OR cadence_days IS NOT NULL)
  )
);

DO $$
BEGIN
  ALTER TABLE public.release_notices
    ADD CONSTRAINT release_notices_rule_fk
    FOREIGN KEY (rule_id) REFERENCES public.site_notification_rules (id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.site_notification_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS site_notification_rules_admin ON public.site_notification_rules;
CREATE POLICY site_notification_rules_admin
  ON public.site_notification_rules
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_notification_rules TO authenticated;
GRANT ALL ON public.site_notification_rules TO service_role;

CREATE OR REPLACE FUNCTION public.site_notification_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_site_notification_rules_touch ON public.site_notification_rules;
CREATE TRIGGER trg_site_notification_rules_touch
  BEFORE UPDATE ON public.site_notification_rules
  FOR EACH ROW EXECUTE FUNCTION public.site_notification_touch();

-- One row per price rule per day: what the daily notice says.
CREATE TABLE IF NOT EXISTS public.site_notification_price_moves (
  rule_id UUID NOT NULL REFERENCES public.site_notification_rules (id) ON DELETE CASCADE,
  day DATE NOT NULL,
  moves INTEGER NOT NULL DEFAULT 0,
  top_material TEXT,
  top_market TEXT,
  top_pct NUMERIC,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (rule_id, day)
);
ALTER TABLE public.site_notification_price_moves ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS site_notification_price_moves_admin_read ON public.site_notification_price_moves;
CREATE POLICY site_notification_price_moves_admin_read
  ON public.site_notification_price_moves
  FOR SELECT
  TO authenticated
  USING (public.is_admin());
GRANT SELECT ON public.site_notification_price_moves TO authenticated;
GRANT ALL ON public.site_notification_price_moves TO service_role;

-- ---------------------------------------------------------
-- 3. Writing a notice
-- ---------------------------------------------------------

-- Fill {placeholders} from p_vars and tidy spaces. Unknown ones stay as typed.
CREATE OR REPLACE FUNCTION public.site_notification_render(p_template TEXT, p_vars JSONB)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_out TEXT := coalesce(p_template, '');
  v_key TEXT;
  v_val TEXT;
BEGIN
  FOR v_key, v_val IN SELECT key, value FROM jsonb_each_text(coalesce(p_vars, '{}'::jsonb)) LOOP
    v_out := replace(v_out, '{' || v_key || '}', coalesce(v_val, ''));
  END LOOP;
  RETURN btrim(regexp_replace(v_out, '\s+', ' ', 'g'));
END;
$$;

-- "+6.2%" / "-3%"
CREATE OR REPLACE FUNCTION public.site_notification_pct(p NUMERIC)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN p >= 0 THEN '+' ELSE '-' END
    || trim(trailing '.' FROM trim(trailing '0' FROM to_char(abs(round(p, 1)), 'FM9999990.0')))
    || '%';
$$;

-- Write (or, for the same key, rewrite) a rule's notice and count it.
CREATE OR REPLACE FUNCTION public.site_notification_publish(
  p_rule public.site_notification_rules,
  p_key TEXT,
  p_vars JSONB,
  p_href TEXT DEFAULT NULL,
  p_source TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id    UUID;
  v_new   BOOLEAN;
  v_title TEXT := left(public.site_notification_render(p_rule.title_template, p_vars), 140);
  v_body  TEXT := left(public.site_notification_render(p_rule.body_template, p_vars), 400);
  v_href  TEXT := coalesce(p_rule.href, p_href);
BEGIN
  IF v_title = '' THEN
    RETURN NULL;
  END IF;
  -- A link that does not stay on the site is dropped, not published.
  IF v_href IS NOT NULL AND v_href !~ '^/([^/\\]|$)' THEN
    v_href := NULL;
  END IF;
  INSERT INTO public.release_notices AS n (
    notice_key, title, body, category, href, audience, show_banner, show_in_bell,
    source, rule_id, is_active, published_at, expires_at
  ) VALUES (
    p_key, v_title, v_body, p_rule.category, v_href, p_rule.audience,
    p_rule.show_banner, p_rule.show_in_bell, coalesce(p_source, p_rule.kind), p_rule.id,
    true, now(), now() + make_interval(hours => p_rule.lifetime_hours)
  )
  ON CONFLICT (notice_key) DO UPDATE
    SET title = EXCLUDED.title,
        body = EXCLUDED.body,
        href = EXCLUDED.href,
        expires_at = GREATEST(n.expires_at, EXCLUDED.expires_at)
    -- A notice an admin ended stays ended.
    WHERE n.is_active
  RETURNING id, (xmax = 0) INTO v_id, v_new;

  IF v_id IS NOT NULL THEN
    UPDATE public.site_notification_rules
       SET last_fired_at = now(),
           fire_count = fire_count + CASE WHEN v_new THEN 1 ELSE 0 END
     WHERE id = p_rule.id;
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.site_notification_publish(
  public.site_notification_rules, TEXT, JSONB, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_notification_publish(
  public.site_notification_rules, TEXT, JSONB, TEXT, TEXT
) TO service_role;

-- A rule is live when on and inside its window.
CREATE OR REPLACE FUNCTION public.site_notification_rule_live(p_rule public.site_notification_rules)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT p_rule.enabled
     AND p_rule.starts_at <= now()
     AND (p_rule.ends_at IS NULL OR p_rule.ends_at > now());
$$;

-- ---------------------------------------------------------
-- 4. Price changes
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.site_notification_price_move(
  p_material TEXT,
  p_market TEXT,
  p_old NUMERIC,
  p_new NUMERIC
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rule  public.site_notification_rules;
  v_pct   NUMERIC;
  v_day   DATE := (now() AT TIME ZONE 'UTC')::DATE;
  v_move  public.site_notification_price_moves;
  v_count INTEGER := 0;
BEGIN
  IF p_old IS NULL OR p_new IS NULL OR p_old <= 0 OR p_new < 0 OR p_old = p_new THEN
    RETURN 0;
  END IF;
  v_pct := (p_new - p_old) / p_old * 100;

  FOR v_rule IN
    SELECT * FROM public.site_notification_rules
     WHERE kind = 'price_change'
     ORDER BY created_at
  LOOP
    CONTINUE WHEN NOT public.site_notification_rule_live(v_rule);
    CONTINUE WHEN abs(v_pct) < v_rule.threshold_pct;
    CONTINUE WHEN v_rule.markets IS NOT NULL AND cardinality(v_rule.markets) > 0
      AND NOT EXISTS (
        SELECT 1 FROM unnest(v_rule.markets) m WHERE lower(m) = lower(coalesce(p_market, ''))
      );

    INSERT INTO public.site_notification_price_moves AS pm
      (rule_id, day, moves, top_material, top_market, top_pct)
    VALUES (v_rule.id, v_day, 1, p_material, p_market, v_pct)
    ON CONFLICT (rule_id, day) DO UPDATE
      SET moves = pm.moves + 1,
          top_material = CASE WHEN abs(EXCLUDED.top_pct) > abs(pm.top_pct)
                              THEN EXCLUDED.top_material ELSE pm.top_material END,
          top_market = CASE WHEN abs(EXCLUDED.top_pct) > abs(pm.top_pct)
                            THEN EXCLUDED.top_market ELSE pm.top_market END,
          top_pct = CASE WHEN abs(EXCLUDED.top_pct) > abs(pm.top_pct)
                         THEN EXCLUDED.top_pct ELSE pm.top_pct END,
          updated_at = now()
    RETURNING * INTO v_move;

    PERFORM public.site_notification_publish(
      v_rule,
      'price:' || v_rule.id || ':' || v_day,
      jsonb_build_object(
        'prices', v_move.moves || CASE WHEN v_move.moves = 1 THEN ' price' ELSE ' prices' END,
        'material', coalesce(v_move.top_material, 'A material'),
        'change', public.site_notification_pct(v_move.top_pct),
        'market', coalesce(v_move.top_market, ''),
        'in_market', CASE WHEN coalesce(v_move.top_market, '') = '' THEN ''
                          ELSE ' in ' || v_move.top_market END
      )
    );
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.site_notification_price_move(TEXT, TEXT, NUMERIC, NUMERIC)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.site_notification_price_move(TEXT, TEXT, NUMERIC, NUMERIC)
  TO service_role;

CREATE OR REPLACE FUNCTION public.site_notification_on_market_price()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    PERFORM public.site_notification_price_move(
      coalesce(nullif(NEW.product_name, ''), NEW.material_slug),
      coalesce(nullif(NEW.market_name, ''), NEW.market),
      OLD.current_price,
      NEW.current_price
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'site_notification_price_move skipped: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.site_notification_on_price_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    PERFORM public.site_notification_price_move(NEW.material_name, NULL, NEW.old_price, NEW.new_price);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'site_notification_price_move skipped: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.market_material_prices') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_market_price ON public.market_material_prices;
    CREATE TRIGGER trg_site_notification_market_price
      AFTER UPDATE OF current_price ON public.market_material_prices
      FOR EACH ROW
      WHEN (OLD.current_price IS DISTINCT FROM NEW.current_price)
      EXECUTE FUNCTION public.site_notification_on_market_price();
  END IF;
  IF to_regclass('public.material_price_history') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_price_history ON public.material_price_history;
    CREATE TRIGGER trg_site_notification_price_history
      AFTER INSERT ON public.material_price_history
      FOR EACH ROW
      EXECUTE FUNCTION public.site_notification_on_price_history();
  END IF;
END $$;

-- ---------------------------------------------------------
-- 5. New features
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.site_notification_on_product_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rule public.site_notification_rules;
BEGIN
  IF NOT NEW.is_published THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.is_published THEN
    RETURN NEW;
  END IF;
  BEGIN
    FOR v_rule IN
      SELECT * FROM public.site_notification_rules
       WHERE kind = 'feature_release'
       ORDER BY created_at
    LOOP
      CONTINUE WHEN NOT public.site_notification_rule_live(v_rule);
      CONTINUE WHEN v_rule.update_categories IS NOT NULL
        AND cardinality(v_rule.update_categories) > 0
        AND NOT (NEW.category = ANY (v_rule.update_categories));
      PERFORM public.site_notification_publish(
        v_rule,
        'feature:' || v_rule.id || ':' || NEW.id,
        jsonb_build_object(
          'title', NEW.title,
          'summary', NEW.summary,
          'area', coalesce(NEW.product_area, '')
        ),
        NEW.link_path
      );
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'site_notification feature notice skipped: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.product_updates') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_site_notification_product_update ON public.product_updates;
    CREATE TRIGGER trg_site_notification_product_update
      AFTER INSERT OR UPDATE OF is_published ON public.product_updates
      FOR EACH ROW
      EXECUTE FUNCTION public.site_notification_on_product_update();
  END IF;
END $$;

-- ---------------------------------------------------------
-- 6. Reminders
-- ---------------------------------------------------------
-- Occurrence n is due from starts_at + n × cadence_days. Each is published
-- once. p_force publishes one rule now, whatever its schedule says, and
-- counts as its current occurrence.
CREATE OR REPLACE FUNCTION public.run_site_notification_reminders(
  p_rule_id UUID DEFAULT NULL,
  p_force BOOLEAN DEFAULT false
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rule  public.site_notification_rules;
  v_occ   INTEGER;
  v_key   TEXT;
  v_count INTEGER := 0;
BEGIN
  -- Through the API, only an admin or the service role may run this. The
  -- scheduler connects directly (not as the API's authenticator role) with
  -- no signed-in user; anonymous callers have no EXECUTE grant at all.
  IF NOT public.is_admin() AND (
       auth.uid() IS NOT NULL
       OR (session_user::TEXT = 'authenticator'
           AND coalesce(
                 nullif(current_setting('request.jwt.claim.role', true), ''),
                 nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
               ) IS DISTINCT FROM 'service_role')
     ) THEN
    RAISE EXCEPTION 'Only admins can run site notification reminders'
      USING ERRCODE = '42501';
  END IF;
  IF p_force AND p_rule_id IS NULL THEN
    RAISE EXCEPTION 'Publishing now needs a rule';
  END IF;

  FOR v_rule IN
    SELECT * FROM public.site_notification_rules
     WHERE kind = 'reminder'
       AND (p_rule_id IS NULL OR id = p_rule_id)
     ORDER BY created_at
     FOR UPDATE
  LOOP
    IF p_force THEN
      v_occ := GREATEST(0, floor(extract(epoch FROM (now() - v_rule.starts_at))
                                 / (v_rule.cadence_days * 86400))::INTEGER);
      v_key := 'reminder:' || v_rule.id || ':now:' || floor(extract(epoch FROM clock_timestamp()) * 1000)::BIGINT;
    ELSE
      CONTINUE WHEN NOT public.site_notification_rule_live(v_rule);
      v_occ := floor(extract(epoch FROM (now() - v_rule.starts_at))
                     / (v_rule.cadence_days * 86400))::INTEGER;
      CONTINUE WHEN v_rule.last_occurrence IS NOT NULL AND v_rule.last_occurrence >= v_occ;
      v_key := 'reminder:' || v_rule.id || ':' || v_occ;
    END IF;

    IF public.site_notification_publish(
         v_rule, v_key,
         jsonb_build_object('date', to_char(now() AT TIME ZONE 'UTC', 'FMDD Mon YYYY'))
       ) IS NOT NULL THEN
      v_count := v_count + 1;
    END IF;
    UPDATE public.site_notification_rules
       SET last_occurrence = GREATEST(coalesce(last_occurrence, -1), v_occ)
     WHERE id = v_rule.id;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.run_site_notification_reminders(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_site_notification_reminders(UUID, BOOLEAN)
  TO authenticated, service_role;

-- Hourly, five past. Skipped quietly where pg_cron is not installed.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'site-notification-reminders';
    PERFORM cron.schedule(
      'site-notification-reminders',
      '5 * * * *',
      'select public.run_site_notification_reminders()'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'site-notification-reminders schedule not created: %', SQLERRM;
END $$;
