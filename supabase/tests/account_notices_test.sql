-- =========================================================
-- Account notices: behavioural checks for
-- supabase/migrations/20261219180000_account_notices.sql
--
-- Everything runs in a transaction that is rolled back; seed rows never
-- persist. Any failed check raises and aborts the run.
-- Run locally with account_notices_stub_schema.sql (see that file), or
-- against a Supabase branch database where the migration is applied.
-- =========================================================
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'notice-a@example.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'notice-b@example.invalid');

CREATE TEMP TABLE expect (n INT);

CREATE OR REPLACE FUNCTION pg_temp.check(p_name TEXT, p_ok BOOLEAN, p_detail TEXT DEFAULT '')
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL %: %', p_name, p_detail;
  END IF;
  RAISE NOTICE 'ok  %', p_name;
END $$;

-- ---------- plan ----------
INSERT INTO public.user_paid_status (user_id, is_paid, plan, paid_until)
VALUES ('a0000000-0000-0000-0000-000000000001', TRUE, 'pro_monthly',
        '2027-01-19 10:00:00+00');

SELECT pg_temp.check('a new paid plan posts one account notice',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE user_id = 'a0000000-0000-0000-0000-000000000001'
      AND category = 'account' AND title = 'Your plan is active'
      AND body = 'Pro Monthly plan, paid through 19 Jan 2027.'
      AND href = '/profile'),
  (SELECT string_agg(title || ' | ' || coalesce(body,''), '; ') FROM public.user_notifications));

UPDATE public.user_paid_status SET updated_at = now()
 WHERE user_id = 'a0000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('touching the row without changing the plan posts nothing',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE user_id = 'a0000000-0000-0000-0000-000000000001'));

UPDATE public.user_paid_status SET paid_until = '2027-02-18 10:00:00+00'
 WHERE user_id = 'a0000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('a longer paid window reads as a renewal',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'Your plan was renewed'
      AND body = 'Pro Monthly plan, paid through 18 Feb 2027.'));

UPDATE public.user_paid_status SET is_paid = FALSE
 WHERE user_id = 'a0000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('a revoked plan says it ended and links to pricing',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'Your plan has ended' AND href = '/pricing'));

INSERT INTO public.user_paid_status (user_id, is_paid, plan, paid_until)
VALUES ('a0000000-0000-0000-0000-000000000002', FALSE, NULL, NULL);
SELECT pg_temp.check('an unpaid status row posts nothing',
  (SELECT count(*) = 0 FROM public.user_notifications
    WHERE user_id = 'a0000000-0000-0000-0000-000000000002'));

UPDATE public.user_paid_status SET is_paid = TRUE, plan = NULL, paid_until = NULL
 WHERE user_id = 'a0000000-0000-0000-0000-000000000002';
SELECT pg_temp.check('an open-ended admin grant without a plan name still reads well',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE user_id = 'a0000000-0000-0000-0000-000000000002'
      AND title = 'Your plan is active' AND body = 'Paid plan, with no end date.'));

-- ---------- credits ----------
DELETE FROM public.user_notifications;

INSERT INTO public.credit_transactions (user_id, amount, type, reason, balance_after)
VALUES ('a0000000-0000-0000-0000-000000000001', 25, 'admin_adjust', 'goodwill', 40);
SELECT pg_temp.check('an admin top-up says how many and the new balance',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'Credits added to your account'
      AND body = '25 credits added. Your balance is 40 credits.' AND href = '/credits'));

INSERT INTO public.credit_transactions (user_id, amount, type, reason, balance_after)
VALUES ('a0000000-0000-0000-0000-000000000001', -1, 'admin_adjust', 'correction', 39);
SELECT pg_temp.check('an admin removal is worded as a removal, singular',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'Credits removed from your account'
      AND body = '1 credit removed. Your balance is 39 credits.'));

INSERT INTO public.credit_transactions (user_id, amount, type, reason, balance_after)
VALUES ('a0000000-0000-0000-0000-000000000001', 5, 'earn', 'daily task', 44),
       ('a0000000-0000-0000-0000-000000000001', -4, 'spend', 'ai estimate', 40);
SELECT pg_temp.check('everyday earning and spending stay quiet',
  (SELECT count(*) = 2 FROM public.user_notifications));

INSERT INTO public.credit_transactions (user_id, amount, type, reason, balance_after)
VALUES ('a0000000-0000-0000-0000-000000000001', -40, 'spend', 'ai estimate', 0);
SELECT pg_temp.check('spending the last credit says so',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'You have used all your credits' AND href = '/credits'));

-- ---------- pauses ----------
DELETE FROM public.user_notifications;

INSERT INTO public.frelux_account_pauses
  (id, account_id, reason, evidence, risk_level, risk_score, paused_at, expires_at)
VALUES ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002',
        'INTERNAL: spam burst from 3 IPs', '[{"signal":"spam"}]', 'HIGH', 82,
        '2026-12-19 12:00:00+00', '2026-12-22 12:00:00+00');
SELECT pg_temp.check('a pause tells the person when it lifts and where to get help',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE user_id = 'a0000000-0000-0000-0000-000000000002'
      AND title = 'Your account is temporarily paused'
      AND body LIKE '%lifts by 22 Dec 2026 (UTC)%' AND href = '/contact'));
SELECT pg_temp.check('a pause notice never carries the internal reason or score',
  (SELECT count(*) = 0 FROM public.user_notifications
    WHERE body ILIKE '%spam%' OR body LIKE '%82%' OR body ILIKE '%INTERNAL%'));

UPDATE public.frelux_account_pauses SET appeal_text = 'please review'
 WHERE id = 'b0000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('an appeal being recorded posts nothing',
  (SELECT count(*) = 1 FROM public.user_notifications));

UPDATE public.frelux_account_pauses SET final_owner_decision = 'REINSTATE'
 WHERE id = 'b0000000-0000-0000-0000-000000000001';
SELECT pg_temp.check('reinstatement says the account is active again',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE title = 'Your account is active again'));

-- ---------- safety ----------
SELECT pg_temp.check('a replayed notice does not stack',
  (SELECT count(*) = 1 FROM public.user_notifications
    WHERE dedupe_key = 'pause:b0000000-0000-0000-0000-000000000001'));

DROP TABLE public.user_notifications CASCADE;
INSERT INTO public.credit_transactions (user_id, amount, type, reason, balance_after)
VALUES ('a0000000-0000-0000-0000-000000000001', 10, 'admin_adjust', 'still recorded', 10);
SELECT pg_temp.check('a broken inbox never blocks the credit write',
  (SELECT count(*) = 1 FROM public.credit_transactions WHERE reason = 'still recorded'));

SELECT pg_temp.check('the API roles cannot call the notice writer',
  NOT has_function_privilege('authenticated',
    'public.post_account_notice(uuid,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
    'public.post_account_notice(uuid,text,text,text,text)', 'EXECUTE'));

ROLLBACK;
