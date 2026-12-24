-- Exact totals for the admin Credits & Rewarded Ads overview.
--
-- The page used to add up the latest 100 wallets and 100 ad events in the
-- browser, so once there were more, "Total Issued", "Total Consumed",
-- "Ads Completed" and "Credits from Ads" understated the real figures.
-- (credit_wallets and rewarded_ad_credit_events are also read-own under RLS,
-- so a browser read can only ever see the rows the policies allow.)
--
-- This function sums every row on the server. It is SECURITY DEFINER so the
-- sums are not cut down by row-level security, and it refuses anyone who is
-- not an admin (public.is_admin()), so no per-user data leaves the database:
-- only five totals.

create or replace function public.admin_credit_overview_totals()
returns table (
  wallet_count     bigint,
  total_issued     bigint,
  total_consumed   bigint,
  ads_completed    bigint,
  credits_from_ads bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_credit_overview_totals: admin only'
      using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.credit_wallets)::bigint,
    (select coalesce(sum(w.total_earned), 0) from public.credit_wallets w)::bigint,
    (select coalesce(sum(w.total_spent), 0) from public.credit_wallets w)::bigint,
    (select count(*) from public.rewarded_ad_credit_events e
       where e.status = 'completed')::bigint,
    (select coalesce(sum(e.credits_awarded), 0) from public.rewarded_ad_credit_events e
       where e.status = 'completed')::bigint;
end;
$$;

revoke all on function public.admin_credit_overview_totals() from public;
revoke all on function public.admin_credit_overview_totals() from anon;
grant execute on function public.admin_credit_overview_totals() to authenticated;
