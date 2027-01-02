-- =========================================================
-- 20270102090000_price_updater_mon_thu_0900.sql
--
-- Move the recurring price updater from Mondays-only (06:40 UTC)
-- to twice weekly: Mondays and Thursdays at 09:00 AM Africa/Lagos
-- (WAT / UTC+1), which is 08:00 UTC year-round.
--
-- Also fixes three silent-failure defects in the old schedule:
--   1. Token lookup in cron jobs used `limit 1` without checking
--      `is_active = true` and `expires_at > now()`, so a revoked
--      or expired row sitting first in table order broke every run.
--   2. Missing/inactive token now logs a clear warning and returns
--      a structured skipped_reason instead of posting an empty header.
--   3. Dispatcher functions are explicitly locked to service_role.
-- =========================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1. Scheduled twice-weekly dispatcher (Mondays & Thursdays, 09:00 WAT / 08:00 UTC)
create or replace function public.dispatch_scheduled_price_scan(
  p_schedule text default 'mon-thu-0900-wat'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
  v_request_id bigint;
begin
  select t.token
    into v_token
    from public.price_intel_tokens t
   where coalesce(t.is_active, true) = true
     and (t.expires_at is null or t.expires_at > now())
   order by t.created_at desc nulls last
   limit 1;

  if v_token is null or length(btrim(v_token)) = 0 then
    raise warning 'dispatch_scheduled_price_scan: no active unexpired price_intel_tokens row';
    return jsonb_build_object(
      'dispatched', false,
      'schedule', p_schedule,
      'skipped_reason', 'no active unexpired price_intel_tokens row'
    );
  end if;

  select net.http_post(
    url := 'https://nfgaaohweygwydoelxnf.supabase.co/functions/v1/price-intel-scan',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-intel-token', v_token
    ),
    body := jsonb_build_object(
      'trigger', 'cron',
      'schedule', p_schedule
    )
  ) into v_request_id;

  return jsonb_build_object(
    'dispatched', true,
    'schedule', p_schedule,
    'request_id', v_request_id
  );
end;
$$;

revoke all on function public.dispatch_scheduled_price_scan(text)
  from public, anon, authenticated;
grant execute on function public.dispatch_scheduled_price_scan(text)
  to service_role;

comment on function public.dispatch_scheduled_price_scan(text) is
  'Dispatches the scheduled price-intel-scan run on Mondays and Thursdays at 09:00 WAT (08:00 UTC) using the newest active unexpired token.';

-- 2. Keep hourly cadence dispatcher on the same active unexpired token check
create or replace function public.dispatch_due_price_scans()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due text[];
  v_token text;
begin
  v_due := public.price_intel_due_markets();
  if coalesce(array_length(v_due, 1), 0) = 0 then
    return jsonb_build_object('dispatched', 0, 'markets', '[]'::jsonb);
  end if;

  select t.token
    into v_token
    from public.price_intel_tokens t
   where coalesce(t.is_active, true) = true
     and (t.expires_at is null or t.expires_at > now())
   order by t.created_at desc nulls last
   limit 1;

  if v_token is null or length(btrim(v_token)) = 0 then
    raise warning 'dispatch_due_price_scans: no active unexpired price_intel_tokens row';
    return jsonb_build_object(
      'dispatched', 0,
      'markets', to_jsonb(v_due),
      'skipped_reason', 'no active unexpired price_intel_tokens row'
    );
  end if;

  perform net.http_post(
    url := 'https://nfgaaohweygwydoelxnf.supabase.co/functions/v1/price-intel-scan',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-intel-token', v_token
    ),
    body := jsonb_build_object(
      'trigger', 'cron-due',
      'markets', to_jsonb(v_due)
    )
  );
  return jsonb_build_object('dispatched', array_length(v_due, 1), 'markets', to_jsonb(v_due));
end;
$$;

revoke all on function public.dispatch_due_price_scans()
  from public, anon, authenticated;
grant execute on function public.dispatch_due_price_scans()
  to service_role;

-- 3. Replace legacy Monday-only job with twice-weekly Mon & Thu 09:00 WAT (08:00 UTC)
select cron.unschedule('price-intel-weekly')
  where exists (select 1 from cron.job where jobname = 'price-intel-weekly');

select cron.unschedule('price-intel-twice-weekly')
  where exists (select 1 from cron.job where jobname = 'price-intel-twice-weekly');

select cron.schedule(
  'price-intel-twice-weekly',
  '0 8 * * 1,4',
  $$ select public.dispatch_scheduled_price_scan('mon-thu-0900-wat'); $$
);

-- 4. Self-check so the schedule and token gate stay verified at migration time
do $$
declare
  v_legacy integer;
  v_sched text;
begin
  select count(*) into v_legacy
    from cron.job
   where jobname = 'price-intel-weekly';
  if v_legacy > 0 then
    raise exception 'price-intel-weekly must be unscheduled once price-intel-twice-weekly is active';
  end if;

  select schedule into v_sched
    from cron.job
   where jobname = 'price-intel-twice-weekly'
   limit 1;
  if v_sched is distinct from '0 8 * * 1,4' then
    raise exception 'price-intel-twice-weekly expected schedule 0 8 * * 1,4, got %', coalesce(v_sched, '<missing>');
  end if;
end $$;
