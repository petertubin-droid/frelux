-- Rollback for 20261224130000_admin_read_all_credit_data.sql.
-- Admins go back to reading only their own credit rows; read-own policies are untouched.
drop policy if exists "credit_wallets_admin_read" on public.credit_wallets;
drop policy if exists "credit_transactions_admin_read" on public.credit_transactions;
drop policy if exists "rewarded_ad_credit_events_admin_read" on public.rewarded_ad_credit_events;
drop policy if exists "ai_feature_usage_admin_read" on public.ai_feature_usage;
