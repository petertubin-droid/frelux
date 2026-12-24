-- Admins can read every user's credit data.
--
-- credit_wallets, credit_transactions, rewarded_ad_credit_events and
-- ai_feature_usage were read-own only, so the admin Credits & Ads page
-- (User Balances, Transactions, Audit) could only list the signed-in admin's
-- own rows. These policies add READ access for admins (public.is_admin(),
-- profiles.role = 'admin'). Nothing else changes:
--   - ordinary users still see only their own rows (the read-own policies stay);
--   - no INSERT / UPDATE / DELETE policy is added: writes still go through the
--     existing SECURITY DEFINER functions and the service role;
--   - anon gets nothing.
-- Permissive policies are OR-ed, so a row is visible when it is the caller's
-- own OR the caller is an admin.

grant select on public.credit_wallets            to authenticated;
grant select on public.credit_transactions       to authenticated;
grant select on public.rewarded_ad_credit_events to authenticated;
grant select on public.ai_feature_usage          to authenticated;

drop policy if exists "credit_wallets_admin_read" on public.credit_wallets;
create policy "credit_wallets_admin_read" on public.credit_wallets
  for select to authenticated using (public.is_admin());

drop policy if exists "credit_transactions_admin_read" on public.credit_transactions;
create policy "credit_transactions_admin_read" on public.credit_transactions
  for select to authenticated using (public.is_admin());

drop policy if exists "rewarded_ad_credit_events_admin_read" on public.rewarded_ad_credit_events;
create policy "rewarded_ad_credit_events_admin_read" on public.rewarded_ad_credit_events
  for select to authenticated using (public.is_admin());

drop policy if exists "ai_feature_usage_admin_read" on public.ai_feature_usage;
create policy "ai_feature_usage_admin_read" on public.ai_feature_usage
  for select to authenticated using (public.is_admin());
