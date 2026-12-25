-- Behaviour test for 20261225090000_site_notification_automations.sql.
-- Local PostgreSQL only, after site_notifications_stub_schema.sql, the
-- release_notices migration and the automation migration. Every check
-- raises an exception on failure; each pass prints "ok …".
\set ON_ERROR_STOP on
SET client_min_messages = notice;

INSERT INTO public.profiles (id, role) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'user');

-- ---------------------------------------------------------------- rules
DO $$
BEGIN
  BEGIN
    INSERT INTO public.site_notification_rules (kind, name, title_template, href, threshold_pct)
    VALUES ('price_change', 'x', 't', 'https://evil.example', 5);
    RAISE EXCEPTION 'off-site link accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.site_notification_rules (kind, name, title_template, href, threshold_pct)
    VALUES ('price_change', 'x', 't', '//evil.example', 5);
    RAISE EXCEPTION 'protocol-relative link accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.site_notification_rules (kind, name, title_template, show_banner, show_in_bell, threshold_pct)
    VALUES ('price_change', 'x', 't', false, false, 5);
    RAISE EXCEPTION 'rule with nowhere to show accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.site_notification_rules (kind, name, title_template)
    VALUES ('price_change', 'x', 't');
    RAISE EXCEPTION 'price rule without threshold accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.site_notification_rules (kind, name, title_template)
    VALUES ('reminder', 'x', 't');
    RAISE EXCEPTION 'reminder without cadence accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.release_notices (title, body, href) VALUES ('t', '', 'https://x.example');
    RAISE EXCEPTION 'notice with off-site link accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  RAISE NOTICE 'ok rules and notices refuse off-site links, no channel and missing settings';
END $$;

INSERT INTO public.site_notification_rules
  (id, kind, name, enabled, category, title_template, body_template, href, threshold_pct, markets)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'price_change', 'Nigeria 5%', true, 'price',
   '{prices} changed today', 'Largest: {material} {change}{in_market}.', '/material-prices', 5, ARRAY['nigeria']),
  ('10000000-0000-0000-0000-000000000002', 'price_change', 'All 10%', true, 'price',
   '{prices} moved', '{material} {change}', NULL, 10, NULL),
  ('10000000-0000-0000-0000-000000000003', 'price_change', 'Off', false, 'price',
   'should not fire', '', NULL, 0.1, NULL);
INSERT INTO public.site_notification_rules
  (id, kind, name, enabled, category, title_template, threshold_pct, starts_at)
VALUES
  ('10000000-0000-0000-0000-000000000004', 'price_change', 'Later', true, 'price',
   'not yet', 0.1, now() + interval '2 days');

INSERT INTO public.market_material_prices (id, market, market_name, material_slug, product_name, current_price) VALUES
  ('20000000-0000-0000-0000-000000000001', 'NG', 'Nigeria', 'cement', 'Cement 50kg', 100),
  ('20000000-0000-0000-0000-000000000002', 'GH', 'Ghana', 'sand', 'Sharp sand', 100),
  ('20000000-0000-0000-0000-000000000003', 'NG', 'Nigeria', 'rod', 'Iron rod 12mm', 200);

-- ---------------------------------------------------------------- prices
UPDATE public.market_material_prices SET current_price = 106 WHERE id = '20000000-0000-0000-0000-000000000001';
DO $$
DECLARE n public.release_notices;
BEGIN
  IF (SELECT count(*) FROM public.release_notices) <> 1 THEN
    RAISE EXCEPTION 'expected one notice after a 6%% Nigeria move, got %', (SELECT count(*) FROM public.release_notices);
  END IF;
  SELECT * INTO n FROM public.release_notices;
  IF n.title <> '1 price changed today' OR n.body <> 'Largest: Cement 50kg +6% in Nigeria.'
     OR n.href <> '/material-prices' OR n.source <> 'price_change' OR n.category <> 'price'
     OR n.rule_id <> '10000000-0000-0000-0000-000000000001' THEN
    RAISE EXCEPTION 'unexpected price notice: % / % / %', n.title, n.body, n.href;
  END IF;
  RAISE NOTICE 'ok a move over the threshold in a chosen market publishes a filled-in notice';
  RAISE NOTICE 'ok the 10%% rule, the switched-off rule and the not-yet-started rule stayed quiet';
END $$;

UPDATE public.market_material_prices SET current_price = 120 WHERE id = '20000000-0000-0000-0000-000000000002';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000001') <> 1 THEN
    RAISE EXCEPTION 'Nigeria rule fired for Ghana';
  END IF;
  IF (SELECT title FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000002') <> '1 price moved' THEN
    RAISE EXCEPTION 'all-markets rule did not fire for a 20%% move';
  END IF;
  RAISE NOTICE 'ok market filter: Ghana only reaches the all-markets rule';
END $$;

UPDATE public.market_material_prices SET current_price = 180 WHERE id = '20000000-0000-0000-0000-000000000003';
DO $$
DECLARE n public.release_notices; r public.site_notification_rules;
BEGIN
  IF (SELECT count(*) FROM public.release_notices) <> 2 THEN
    RAISE EXCEPTION 'expected moves on one day to share a notice, got % notices', (SELECT count(*) FROM public.release_notices);
  END IF;
  SELECT * INTO n FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000001';
  IF n.title <> '2 prices changed today' OR n.body <> 'Largest: Iron rod 12mm -10% in Nigeria.' THEN
    RAISE EXCEPTION 'daily notice not updated: % / %', n.title, n.body;
  END IF;
  SELECT * INTO r FROM public.site_notification_rules WHERE id = '10000000-0000-0000-0000-000000000001';
  IF r.fire_count <> 1 OR r.last_fired_at IS NULL THEN
    RAISE EXCEPTION 'a rewritten daily notice was counted twice (%)', r.fire_count;
  END IF;
  RAISE NOTICE 'ok one notice per rule per day, rewritten with the count and the largest move';
END $$;

-- Small moves and no-op writes do nothing.
UPDATE public.market_material_prices SET current_price = 107 WHERE id = '20000000-0000-0000-0000-000000000001';
UPDATE public.market_material_prices SET current_price = 107 WHERE id = '20000000-0000-0000-0000-000000000001';
DO $$
BEGIN
  IF (SELECT moves FROM public.site_notification_price_moves WHERE rule_id = '10000000-0000-0000-0000-000000000001') <> 2 THEN
    RAISE EXCEPTION 'a move under the threshold was counted';
  END IF;
  RAISE NOTICE 'ok moves under the threshold and unchanged prices are ignored';
END $$;

-- The catalogue price history path.
INSERT INTO public.material_price_history (material_name, old_price, new_price) VALUES ('Granite', 50, 60);
INSERT INTO public.material_price_history (material_name, old_price, new_price) VALUES ('New item', NULL, 60);
DO $$
BEGIN
  IF (SELECT title FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000002') <> '3 prices moved' THEN
    RAISE EXCEPTION 'price history insert did not reach the all-markets rule';
  END IF;
  IF (SELECT moves FROM public.site_notification_price_moves WHERE rule_id = '10000000-0000-0000-0000-000000000001') <> 2 THEN
    RAISE EXCEPTION 'a market-less history row reached a market-limited rule';
  END IF;
  RAISE NOTICE 'ok catalogue price history counts too; a first price (no old price) does not';
END $$;

-- An admin ended the notice: later moves do not bring it back.
UPDATE public.release_notices SET is_active = false WHERE rule_id = '10000000-0000-0000-0000-000000000001';
UPDATE public.market_material_prices SET current_price = 150 WHERE id = '20000000-0000-0000-0000-000000000003';
DO $$
BEGIN
  IF (SELECT is_active FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'an ended notice came back';
  END IF;
  RAISE NOTICE 'ok a notice an admin ended stays ended';
END $$;

-- A broken notice store never blocks a price save.
CREATE FUNCTION pg_temp.break_notices() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'notice store unavailable'; END; $$;
CREATE TRIGGER zz_break BEFORE INSERT OR UPDATE ON public.release_notices
  FOR EACH ROW EXECUTE FUNCTION pg_temp.break_notices();
UPDATE public.market_material_prices SET current_price = 300 WHERE id = '20000000-0000-0000-0000-000000000002';
DROP TRIGGER zz_break ON public.release_notices;
DO $$
BEGIN
  IF (SELECT current_price FROM public.market_material_prices WHERE id = '20000000-0000-0000-0000-000000000002') <> 300 THEN
    RAISE EXCEPTION 'the price save was blocked';
  END IF;
  RAISE NOTICE 'ok the price still saves when the notice cannot be written (one WARNING above)';
END $$;

-- ---------------------------------------------------------------- features
INSERT INTO public.site_notification_rules
  (id, kind, name, enabled, category, title_template, body_template, update_categories, lifetime_hours)
VALUES ('10000000-0000-0000-0000-000000000005', 'feature_release', 'Features', true, 'feature',
        'New: {title}', '{summary}', ARRAY['feature'], 72);
INSERT INTO public.product_updates (id, slug, title, summary, category) VALUES
  ('30000000-0000-0000-0000-000000000001', 'fix-1', 'Fixed a typo', 'Typo', 'fix');
INSERT INTO public.product_updates (id, slug, title, summary, category, link_path) VALUES
  ('30000000-0000-0000-0000-000000000002', 'fence', 'Fence calculator', 'Price a fence in a minute.', 'feature', '/fence-calculator');
UPDATE public.product_updates SET summary = 'Edited' WHERE id = '30000000-0000-0000-0000-000000000002';
UPDATE public.product_updates SET is_published = true WHERE id = '30000000-0000-0000-0000-000000000002';
INSERT INTO public.product_updates (id, slug, title, summary, category, is_published) VALUES
  ('30000000-0000-0000-0000-000000000003', 'draft', 'Roof planner', 'Plan a roof.', 'feature', false);
DO $$
DECLARE n public.release_notices;
BEGIN
  IF (SELECT count(*) FROM public.release_notices WHERE source = 'feature_release') <> 1 THEN
    RAISE EXCEPTION 'expected one feature notice, got %', (SELECT count(*) FROM public.release_notices WHERE source = 'feature_release');
  END IF;
  SELECT * INTO n FROM public.release_notices WHERE source = 'feature_release';
  IF n.title <> 'New: Fence calculator' OR n.body <> 'Price a fence in a minute.' OR n.href <> '/fence-calculator'
     OR n.expires_at - n.published_at <> interval '72 hours' THEN
    RAISE EXCEPTION 'unexpected feature notice: % / % / %', n.title, n.href, n.expires_at - n.published_at;
  END IF;
  RAISE NOTICE 'ok a published feature is announced once, with its link and the rule''s lifetime';
  RAISE NOTICE 'ok fixes (not ticked), edits and unpublished drafts are not announced';
END $$;
UPDATE public.product_updates SET is_published = true WHERE id = '30000000-0000-0000-0000-000000000003';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.release_notices WHERE title = 'New: Roof planner') THEN
    RAISE EXCEPTION 'publishing a draft was not announced';
  END IF;
  RAISE NOTICE 'ok publishing a draft announces it';
END $$;

-- ---------------------------------------------------------------- reminders
INSERT INTO public.site_notification_rules
  (id, kind, name, enabled, category, title_template, body_template, cadence_days, starts_at, audience, show_banner, href)
VALUES
  ('10000000-0000-0000-0000-000000000006', 'reminder', 'Weekly', true, 'reminder',
   'Try Quote Check', 'As of {date}.', 7, now() - interval '15 days', 'signed_in', false, '/quote-check'),
  ('10000000-0000-0000-0000-000000000007', 'reminder', 'Paused', false, 'reminder',
   'Paused tip', '', 1, now() - interval '3 days', 'everyone', true, NULL);
DO $$
DECLARE c INTEGER; r public.site_notification_rules;
BEGIN
  c := public.run_site_notification_reminders();
  IF c <> 1 THEN RAISE EXCEPTION 'expected one reminder, published %', c; END IF;
  SELECT * INTO r FROM public.site_notification_rules WHERE id = '10000000-0000-0000-0000-000000000006';
  IF r.last_occurrence <> 2 OR r.fire_count <> 1 THEN
    RAISE EXCEPTION 'occurrence % / count %', r.last_occurrence, r.fire_count;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.release_notices
                  WHERE notice_key = 'reminder:10000000-0000-0000-0000-000000000006:2'
                    AND audience = 'signed_in' AND NOT show_banner AND href = '/quote-check'
                    AND body LIKE 'As of %') THEN
    RAISE EXCEPTION 'reminder notice not as set';
  END IF;
  c := public.run_site_notification_reminders();
  IF c <> 0 THEN RAISE EXCEPTION 'the same occurrence was published again'; END IF;
  RAISE NOTICE 'ok a due reminder publishes once per occurrence; a paused one does not';

  c := public.run_site_notification_reminders('10000000-0000-0000-0000-000000000007', true);
  IF c <> 1 OR NOT EXISTS (SELECT 1 FROM public.release_notices WHERE title = 'Paused tip') THEN
    RAISE EXCEPTION 'Publish now did not publish';
  END IF;
  RAISE NOTICE 'ok Publish now publishes a rule whatever its schedule';
  BEGIN
    PERFORM public.run_site_notification_reminders(NULL, true);
    RAISE EXCEPTION 'forcing every rule was allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Publishing now needs a rule' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'ok Publish now needs a single rule';
END $$;

-- ---------------------------------------------------------------- access
INSERT INTO public.release_notices (notice_key, title, body, audience) VALUES
  ('aud-everyone', 'For everyone', '', 'everyone'),
  ('aud-members', 'For members', '', 'signed_in'),
  ('aud-admins', 'For admins', '', 'admins');
INSERT INTO public.release_notices (notice_key, title, body, published_at, expires_at) VALUES
  ('scheduled', 'Tomorrow', '', now() + interval '1 day', now() + interval '2 days');

SET ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', false);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key IN ('aud-members', 'aud-admins', 'scheduled')) THEN
    RAISE EXCEPTION 'a visitor saw a notice not meant for them';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key = 'aud-everyone') THEN
    RAISE EXCEPTION 'a visitor missed a public notice';
  END IF;
  IF EXISTS (SELECT 1 FROM public.site_notification_rules) THEN
    RAISE EXCEPTION 'a visitor read the rules';
  END IF;
  RAISE NOTICE 'ok visitors see only live public notices and no rules';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ok visitors see only live public notices and no rules';
END $$;
DO $$
BEGIN
  BEGIN
    PERFORM public.run_site_notification_reminders();
    RAISE EXCEPTION 'a visitor ran the reminders';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.release_notices (title, body) VALUES ('spam', '');
    RAISE EXCEPTION 'a visitor published a notice';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'ok visitors cannot publish or run reminders';
END $$;
RESET ROLE;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key = 'aud-members') THEN
    RAISE EXCEPTION 'a member missed a members notice';
  END IF;
  IF EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key = 'aud-admins') THEN
    RAISE EXCEPTION 'a member saw an admins-only notice';
  END IF;
  IF EXISTS (SELECT 1 FROM public.site_notification_rules) THEN
    RAISE EXCEPTION 'a member read the rules';
  END IF;
  BEGIN
    INSERT INTO public.release_notices (title, body) VALUES ('spam', '');
    RAISE EXCEPTION 'a member published a notice';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.release_notices SET title = 'hacked' WHERE notice_key = 'aud-everyone';
  BEGIN
    PERFORM public.run_site_notification_reminders('10000000-0000-0000-0000-000000000006', true);
    RAISE EXCEPTION 'a member forced a reminder';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.site_notification_price_move('x', NULL, 1, 100);
    RAISE EXCEPTION 'a member called the price automation directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'ok members see members notices, not admins ones, and cannot write or run anything';
END $$;
RESET ROLE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.release_notices WHERE title = 'hacked') THEN
    RAISE EXCEPTION 'a member edited a notice';
  END IF;
END $$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
DO $$
DECLARE c INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key = 'aud-admins') THEN
    RAISE EXCEPTION 'an admin missed an admins notice';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.release_notices WHERE notice_key = 'scheduled') THEN
    RAISE EXCEPTION 'an admin cannot see scheduled notices';
  END IF;
  IF (SELECT count(*) FROM public.site_notification_rules) < 7 THEN
    RAISE EXCEPTION 'an admin cannot read the rules';
  END IF;
  INSERT INTO public.release_notices (title, body, audience, source, published_at, expires_at)
    VALUES ('[Test] Weekly', '', 'admins', 'test', now(), now() + interval '30 minutes');
  UPDATE public.site_notification_rules SET enabled = false WHERE id = '10000000-0000-0000-0000-000000000002';
  UPDATE public.release_notices SET is_active = false WHERE notice_key = 'aud-everyone';
  c := public.run_site_notification_reminders('10000000-0000-0000-0000-000000000006', true);
  IF c <> 1 THEN RAISE EXCEPTION 'an admin could not publish a reminder now'; END IF;
  DELETE FROM public.release_notices WHERE notice_key = 'scheduled';
  RAISE NOTICE 'ok admins see every notice and rule, and can publish, end, delete and run reminders';
END $$;
RESET ROLE;

DO $$
BEGIN
  IF (SELECT updated_at > created_at FROM public.site_notification_rules WHERE id = '10000000-0000-0000-0000-000000000002') IS NOT TRUE
     AND (SELECT enabled FROM public.site_notification_rules WHERE id = '10000000-0000-0000-0000-000000000002') THEN
    RAISE EXCEPTION 'rule edit not saved';
  END IF;
  DELETE FROM public.site_notification_rules WHERE id = '10000000-0000-0000-0000-000000000005';
  IF EXISTS (SELECT 1 FROM public.release_notices WHERE rule_id = '10000000-0000-0000-0000-000000000005')
     OR NOT EXISTS (SELECT 1 FROM public.release_notices WHERE title = 'New: Fence calculator') THEN
    RAISE EXCEPTION 'deleting a rule should keep its notices and unlink them';
  END IF;
  RAISE NOTICE 'ok deleting a rule keeps the notices it published';
END $$;

SELECT 'site notification checks passed' AS result;
