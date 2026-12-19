-- Rollback for 20261219180000_account_notices.sql
-- Removes the account-notice triggers and helpers. Rows already written to
-- public.user_notifications are left in place (they belong to the users).
DROP TRIGGER IF EXISTS trg_notify_account_plan_change   ON public.user_paid_status;
DROP TRIGGER IF EXISTS trg_notify_account_credit_change ON public.credit_transactions;
DROP TRIGGER IF EXISTS trg_notify_account_pause_change  ON public.frelux_account_pauses;
DROP FUNCTION IF EXISTS public.notify_account_plan_change();
DROP FUNCTION IF EXISTS public.notify_account_credit_change();
DROP FUNCTION IF EXISTS public.notify_account_pause_change();
DROP FUNCTION IF EXISTS public.post_account_notice(UUID, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.account_notice_credits(INTEGER);
DROP FUNCTION IF EXISTS public.account_notice_date(TIMESTAMPTZ);
