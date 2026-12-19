-- =========================================================
-- Account notices reach the notification bell
-- Migration: 20261219180000_account_notices.sql
--
-- The bell already records saved estimates (client) and Pro Connect
-- messages (trigger on pro_messages). The "account" category had no
-- producer, so a visitor whose plan was activated, whose credits were
-- adjusted or ran out, or whose account was paused or reinstated was
-- never told in the app.
--
-- Each event below writes one row to public.user_notifications with
-- category 'account'. ServerNotificationSync already loads unread rows on
-- sign-in and streams new ones over realtime, so no client change is needed
-- for delivery.
--
-- Rules:
--   * A notice must NEVER block the write that caused it. A payment, a
--     credit spend or a pause is recorded even if the notice fails; the
--     failure is logged as a WARNING.
--   * One row per event (dedupe_key + ON CONFLICT DO NOTHING), so replays
--     and idempotent re-runs do not stack duplicates.
--   * No evidence, risk score or internal reason is ever copied into a
--     pause notice. The person is told what happened and what to do.
--   * Natural plan expiry (paid_until simply passing) writes nothing to the
--     database and therefore raises no notice here.
--
-- Idempotent and safe to re-run.
-- Rollback: supabase/migrations/rollback/20261219180000_account_notices_rollback.sql
-- =========================================================

-- ---------------------------------------------------------
-- 1. One writer for every account notice
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.post_account_notice(
  p_user_id    UUID,
  p_dedupe_key TEXT,
  p_title      TEXT,
  p_body       TEXT,
  p_href       TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR p_title IS NULL OR btrim(p_title) = '' THEN
    RETURN;
  END IF;

  INSERT INTO public.user_notifications (
    user_id, category, dedupe_key, title, body, href
  ) VALUES (
    p_user_id,
    'account',
    p_dedupe_key,
    left(btrim(p_title), 140),
    NULLIF(left(btrim(COALESCE(p_body, '')), 280), ''),
    p_href
  )
  ON CONFLICT (user_id, dedupe_key) DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'post_account_notice skipped for %: %', p_user_id, SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.post_account_notice(UUID, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.post_account_notice(UUID, TEXT, TEXT, TEXT, TEXT)
  TO service_role;

-- "1 credit", "25 credits"
CREATE OR REPLACE FUNCTION public.account_notice_credits(p_amount INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT to_char(abs(p_amount), 'FM999G999G999G990')
         || CASE WHEN abs(p_amount) = 1 THEN ' credit' ELSE ' credits' END;
$$;

-- "19 Jan 2027"
CREATE OR REPLACE FUNCTION public.account_notice_date(p_at TIMESTAMPTZ)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT to_char(p_at AT TIME ZONE 'UTC', 'FMDD Mon YYYY');
$$;

-- ---------------------------------------------------------
-- 2. Plan activated, renewed or ended (user_paid_status)
--    Covers every provider and admin grants/revokes, because all of
--    them end in a write to this one table.
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_account_plan_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now_active BOOLEAN;
  v_was_active BOOLEAN := FALSE;
  v_label      TEXT;
  v_title      TEXT;
  v_body       TEXT;
BEGIN
  BEGIN
    v_now_active := COALESCE(NEW.is_paid, FALSE)
      AND (NEW.paid_until IS NULL OR NEW.paid_until > now());

    IF TG_OP = 'UPDATE' THEN
      v_was_active := COALESCE(OLD.is_paid, FALSE)
        AND (OLD.paid_until IS NULL OR OLD.paid_until > now());
    END IF;

    v_label := COALESCE(
      NULLIF(initcap(replace(btrim(COALESCE(NEW.plan, '')), '_', ' ')), ''),
      'Paid'
    );

    IF v_now_active AND (
         NOT v_was_active
         OR NEW.plan IS DISTINCT FROM OLD.plan
         OR (NEW.paid_until IS NOT NULL AND OLD.paid_until IS NOT NULL
             AND NEW.paid_until > OLD.paid_until)
         OR (NEW.paid_until IS NULL AND OLD.paid_until IS NOT NULL)
       ) THEN
      IF v_was_active AND NEW.plan IS NOT DISTINCT FROM OLD.plan THEN
        v_title := 'Your plan was renewed';
      ELSE
        v_title := 'Your plan is active';
      END IF;

      v_body := v_label || ' plan' || CASE
        WHEN NEW.paid_until IS NULL THEN ', with no end date.'
        ELSE ', paid through ' || public.account_notice_date(NEW.paid_until) || '.'
      END;

      PERFORM public.post_account_notice(
        NEW.user_id,
        'plan:' || lower(v_label) || ':'
          || COALESCE(to_char(NEW.paid_until AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISS'), 'open'),
        v_title,
        v_body,
        '/profile'
      );
    ELSIF v_was_active AND NOT COALESCE(NEW.is_paid, FALSE) THEN
      PERFORM public.post_account_notice(
        NEW.user_id,
        'plan-ended:' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISS'),
        'Your plan has ended',
        'Paid features are no longer available on your account. You can choose a plan at any time.',
        '/pricing'
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_account_plan_change skipped: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

-- ---------------------------------------------------------
-- 3. Credits adjusted by an admin, or the balance reaching zero
--    (credit_transactions is the immutable ledger every wallet change
--    writes to). Everyday earnings are left to the toast that the
--    reward flow already shows, so the bell is not flooded.
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_account_credit_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    IF NEW.type = 'admin_adjust' AND NEW.amount > 0 THEN
      PERFORM public.post_account_notice(
        NEW.user_id,
        'credits-adjust:' || NEW.id::text,
        'Credits added to your account',
        public.account_notice_credits(NEW.amount) || ' added. Your balance is '
          || public.account_notice_credits(NEW.balance_after) || '.',
        '/credits'
      );
    ELSIF NEW.type = 'admin_adjust' AND NEW.amount < 0 THEN
      PERFORM public.post_account_notice(
        NEW.user_id,
        'credits-adjust:' || NEW.id::text,
        'Credits removed from your account',
        public.account_notice_credits(NEW.amount) || ' removed. Your balance is '
          || public.account_notice_credits(NEW.balance_after) || '.',
        '/credits'
      );
    ELSIF NEW.type = 'spend' AND NEW.amount < 0 AND NEW.balance_after = 0 THEN
      PERFORM public.post_account_notice(
        NEW.user_id,
        'credits-empty:' || NEW.id::text,
        'You have used all your credits',
        'Earn or buy credits to keep using the tools that need them.',
        '/credits'
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_account_credit_change skipped: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

-- ---------------------------------------------------------
-- 4. Account paused, reinstated or restricted
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_account_pause_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      PERFORM public.post_account_notice(
        NEW.account_id,
        'pause:' || NEW.id::text,
        'Your account is temporarily paused',
        'Some features are unavailable while recent activity is reviewed. The pause lifts by '
          || public.account_notice_date(NEW.expires_at)
          || ' (UTC) unless it is reviewed sooner. If you think this is a mistake, contact support.',
        '/contact'
      );
    ELSIF TG_OP = 'UPDATE'
          AND NEW.final_owner_decision IS DISTINCT FROM OLD.final_owner_decision THEN
      IF NEW.final_owner_decision = 'REINSTATE' THEN
        PERFORM public.post_account_notice(
          NEW.account_id,
          'pause-reinstated:' || NEW.id::text,
          'Your account is active again',
          'The review is complete and the pause has been lifted.',
          '/profile'
        );
      ELSIF NEW.final_owner_decision = 'RESTRICT' THEN
        PERFORM public.post_account_notice(
          NEW.account_id,
          'pause-restricted:' || NEW.id::text,
          'Some features on your account are restricted',
          'The review is complete. If you think this is a mistake, contact support.',
          '/contact'
        );
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_account_pause_change skipped: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

-- Trigger functions are not callable over the API.
REVOKE ALL ON FUNCTION public.notify_account_plan_change()   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_account_credit_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_account_pause_change()  FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------
-- 5. Attach the triggers (only where the table exists)
-- ---------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.user_paid_status') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_notify_account_plan_change ON public.user_paid_status;
    CREATE TRIGGER trg_notify_account_plan_change
      AFTER INSERT OR UPDATE ON public.user_paid_status
      FOR EACH ROW EXECUTE FUNCTION public.notify_account_plan_change();
  END IF;

  IF to_regclass('public.credit_transactions') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_notify_account_credit_change ON public.credit_transactions;
    CREATE TRIGGER trg_notify_account_credit_change
      AFTER INSERT ON public.credit_transactions
      FOR EACH ROW EXECUTE FUNCTION public.notify_account_credit_change();
  END IF;

  IF to_regclass('public.frelux_account_pauses') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_notify_account_pause_change ON public.frelux_account_pauses;
    CREATE TRIGGER trg_notify_account_pause_change
      AFTER INSERT OR UPDATE OF final_owner_decision ON public.frelux_account_pauses
      FOR EACH ROW EXECUTE FUNCTION public.notify_account_pause_change();
  END IF;
END;
$$;
