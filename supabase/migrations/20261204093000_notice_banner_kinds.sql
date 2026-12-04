-- Notice kinds, long notices, and automatic price announcements
--
-- The strip under the header began as a maintenance ticker. It now carries five
-- more voices: an update, an automatic material price announcement, a plain
-- information line, a holiday greeting and the Christmas message. The tone is
-- stored with the message so the strip never has to guess, and the copy limit
-- rises from 240 characters to 5000 words because a price bulletin or a year-end
-- letter is a notice too.
--
-- Rollback: supabase/migrations/rollback/20261204093000_notice_banner_kinds.down.sql

alter table public.site_settings
  add column if not exists maintenance_banner_kind text not null default 'maintenance',
  add column if not exists maintenance_banner_title text,
  add column if not exists maintenance_banner_expires_at timestamptz,
  add column if not exists price_notice_enabled boolean not null default true,
  add column if not exists price_notice_message text,
  add column if not exists price_notice_at timestamptz;

-- A stored kind is one we render. Anything else would fall back to the
-- maintenance voice in the client, which would be a lie about the tone.
alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_kind;
alter table public.site_settings
  add constraint site_settings_maintenance_banner_kind
  check (
    maintenance_banner_kind in (
      'maintenance',
      'update',
      'price',
      'info',
      'holiday',
      'christmas'
    )
  );

-- 240 characters was the ticker's limit. A notice can now be a full bulletin:
-- 5000 words, capped in characters at the same time so a runaway paste cannot
-- fill the row.
alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_length;
alter table public.site_settings
  add constraint site_settings_maintenance_banner_length
  check (
    maintenance_banner_message is null
    or char_length(btrim(maintenance_banner_message)) <= 30000
  );

alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_words;
alter table public.site_settings
  add constraint site_settings_maintenance_banner_words
  check (
    maintenance_banner_message is null
    or btrim(maintenance_banner_message) = ''
    or array_length(
      regexp_split_to_array(btrim(maintenance_banner_message), '\s+'),
      1
    ) <= 5000
  );

-- No message, no banner: a half-configured row can never show an empty strip.
alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_needs_message;
alter table public.site_settings
  add constraint site_settings_maintenance_banner_needs_message
  check (
    maintenance_banner_enabled = false
    or (
      maintenance_banner_message is not null
      and btrim(maintenance_banner_message) <> ''
    )
  );

comment on column public.site_settings.maintenance_banner_kind is
  'Voice of the strip: maintenance (red), update (green), price (blue), info (plain), holiday, christmas.';
comment on column public.site_settings.maintenance_banner_title is
  'Optional headline shown before the message, and in the full-notice panel.';
comment on column public.site_settings.maintenance_banner_expires_at is
  'When the published notice stops showing. Null means it runs until it is turned off.';
comment on column public.site_settings.maintenance_banner_message is
  'Text of the site notice. Up to 5000 words (30000 characters).';
comment on column public.site_settings.price_notice_enabled is
  'Let a price scan announce its own result on the strip when no operator notice is published.';
comment on column public.site_settings.price_notice_message is
  'The last automatic price announcement, written by the scan trigger.';
comment on column public.site_settings.price_notice_at is
  'When the automatic price announcement was written.';

-- ── Automatic price announcements ──────────────────────────────────────────
--
-- A scan that applies price updates closes its audit row in price_scan_runs. That
-- close is the moment the material price index changed, so it is the moment the
-- site should say so: one blue line, written once per run, no retyping.
--
-- The trigger writes only the price slot. An operator's own notice lives in the
-- maintenance_banner_* columns and is never overwritten, so a maintenance warning
-- or a Christmas greeting stays up while scans keep running underneath.
create or replace function public.publish_price_notice()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  settings_id uuid;
  allow boolean;
  market_count integer;
  price_count integer;
  when_text text;
  body text;
begin
  if new.status is distinct from 'completed' then
    return new;
  end if;
  if coalesce(new.prices_updated, 0) <= 0 then
    return new;
  end if;

  select id, coalesce(price_notice_enabled, true)
    into settings_id, allow
    from public.site_settings
    order by updated_at asc nulls first
    limit 1;

  if settings_id is null or allow is false then
    return new;
  end if;

  market_count := coalesce(new.markets_scanned, 0);
  price_count := coalesce(new.prices_updated, 0);
  when_text := to_char(coalesce(new.finished_at, now()) at time zone 'UTC', 'DD Mon YYYY');
  body := format(
    'Material price update (%s): %s %s refreshed across %s %s. Estimates recalculate on the new index.',
    when_text,
    price_count,
    case when price_count = 1 then 'price' else 'prices' end,
    market_count,
    case when market_count = 1 then 'market' else 'markets' end
  );

  update public.site_settings
    set price_notice_message = body,
        price_notice_at = coalesce(new.finished_at, now())
    where id = settings_id;

  return new;
end;
$$;

drop trigger if exists price_scan_runs_publish_notice on public.price_scan_runs;
create trigger price_scan_runs_publish_notice
  after update of status on public.price_scan_runs
  for each row
  when (new.status = 'completed' and coalesce(new.prices_updated, 0) > 0)
  execute function public.publish_price_notice();

comment on function public.publish_price_notice() is
  'Writes the automatic blue price notice into site_settings when a scan applies price updates.';
