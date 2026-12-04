-- Rollback for 20261204093000_notice_banner_kinds.sql

drop trigger if exists price_scan_runs_publish_notice on public.price_scan_runs;
drop function if exists public.publish_price_notice();

alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_words;

-- Back to the ticker's original ceiling. Rows longer than 240 characters are
-- trimmed first, otherwise the constraint could not be added back.
update public.site_settings
  set maintenance_banner_message = left(maintenance_banner_message, 240)
  where maintenance_banner_message is not null
    and char_length(maintenance_banner_message) > 240;

alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_length;
alter table public.site_settings
  add constraint site_settings_maintenance_banner_length
  check (
    maintenance_banner_message is null
    or char_length(btrim(maintenance_banner_message)) <= 240
  );

alter table public.site_settings
  drop constraint if exists site_settings_maintenance_banner_kind;

alter table public.site_settings
  drop column if exists price_notice_at,
  drop column if exists price_notice_message,
  drop column if exists price_notice_enabled,
  drop column if exists maintenance_banner_expires_at,
  drop column if exists maintenance_banner_title,
  drop column if exists maintenance_banner_kind;
