-- =========================================================
-- Building plan presets an admin publishes from an uploaded drawing
-- Migration: 20261210170000_building_plan_presets.sql
--
-- The design plans used to live only in code, so a new plan needed a deploy.
-- This table holds the plans an admin ingests: upload a drawing, let the
-- ai-plan-extraction function read the rooms and openings, correct the numbers
-- by hand, then publish. A published row joins the six catalogue plans of its
-- building type on the site and in every calculator's plan picker, priced by the
-- same engines, with no redeploy.
--
-- Access:
--   * anyone (anon included) reads PUBLISHED rows only, so the site can list them;
--   * admins (public.is_admin()) read every row and create, change and delete;
--   * the source drawings live in the public 'plan-presets' bucket, written by
--     admins only.
-- Room and opening schedules are JSONB documents so a field can be added to a
-- room without a migration; the columns a list or a card needs are derived from
-- the schedule at save time.
-- =========================================================

select set_config(
  'app.governance_rationale',
  'Admin plan ingestion: published building plan presets with live pricing, without a redeploy',
  true
);

create table if not exists public.building_plan_presets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status text not null default 'draft',
  type_key text not null,
  tier text not null,
  variant_label text not null default 'A',
  roof_style text not null default 'hip',
  name text not null,
  summary text not null default '',
  ceiling_height_m numeric(5,2) not null default 3.00,
  source_image_path text,
  source_image_url text,
  rooms jsonb not null default '[]'::jsonb,
  openings jsonb not null default '[]'::jsonb,
  floor_area_m2 numeric(10,2) not null default 0,
  wall_area_m2 numeric(10,2) not null default 0,
  external_wall_m numeric(10,2) not null default 0,
  internal_wall_m numeric(10,2) not null default 0,
  extraction jsonb,
  created_by uuid references auth.users (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint building_plan_presets_status_valid
    check (status in ('draft', 'published', 'archived')),
  constraint building_plan_presets_tier_valid
    check (tier in ('economy', 'standard', 'luxury')),
  constraint building_plan_presets_roof_valid
    check (roof_style in ('hip', 'gable', 'flat-parapet')),
  constraint building_plan_presets_slug_format
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  constraint building_plan_presets_name_not_blank
    check (length(btrim(name)) > 0),
  constraint building_plan_presets_ceiling_sane
    check (ceiling_height_m between 2 and 6),
  constraint building_plan_presets_rooms_array
    check (jsonb_typeof(rooms) = 'array'),
  constraint building_plan_presets_openings_array
    check (jsonb_typeof(openings) = 'array'),
  -- A published plan must have rooms: an empty schedule cannot be priced.
  constraint building_plan_presets_published_has_rooms
    check (status <> 'published' or jsonb_array_length(rooms) > 0)
);

comment on table public.building_plan_presets is
  'Design plans published by admins from an uploaded drawing. Published rows join the catalogue plans of their building type on the site and in the calculators.';

create index if not exists building_plan_presets_type_status_idx
  on public.building_plan_presets (type_key, status);

alter table public.building_plan_presets enable row level security;

drop policy if exists building_plan_presets_public_read on public.building_plan_presets;
create policy building_plan_presets_public_read
  on public.building_plan_presets
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists building_plan_presets_admin_read on public.building_plan_presets;
create policy building_plan_presets_admin_read
  on public.building_plan_presets
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists building_plan_presets_admin_insert on public.building_plan_presets;
create policy building_plan_presets_admin_insert
  on public.building_plan_presets
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists building_plan_presets_admin_update on public.building_plan_presets;
create policy building_plan_presets_admin_update
  on public.building_plan_presets
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists building_plan_presets_admin_delete on public.building_plan_presets;
create policy building_plan_presets_admin_delete
  on public.building_plan_presets
  for delete
  to authenticated
  using (public.is_admin());

-- updated_at and published_at are the server's clock.
create or replace function public.building_plan_presets_touch()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists building_plan_presets_touch on public.building_plan_presets;
create trigger building_plan_presets_touch
  before insert or update on public.building_plan_presets
  for each row
  execute function public.building_plan_presets_touch();

revoke all on public.building_plan_presets from anon;
grant select on public.building_plan_presets to anon;
grant select, insert, update, delete on public.building_plan_presets to authenticated;

-- ---------------------------------------------------------
-- Source drawings: public read so a published card can show the drawing,
-- admin-only writes.
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'plan-presets', 'plan-presets', true, 10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "plan_presets_public_read" on storage.objects;
create policy "plan_presets_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'plan-presets');

drop policy if exists "plan_presets_admin_insert" on storage.objects;
create policy "plan_presets_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'plan-presets' and public.is_admin());

drop policy if exists "plan_presets_admin_update" on storage.objects;
create policy "plan_presets_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'plan-presets' and public.is_admin())
  with check (bucket_id = 'plan-presets' and public.is_admin());

drop policy if exists "plan_presets_admin_delete" on storage.objects;
create policy "plan_presets_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'plan-presets' and public.is_admin());
