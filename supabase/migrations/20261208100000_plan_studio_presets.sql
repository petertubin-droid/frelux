-- Plan Studio: presets saved to the account, not only to the browser.
--
-- A preset is a document of rooms, floors and placed openings. It belongs to one
-- user, is read and written only by that user, and is stored as JSONB so the
-- editor can add a field without a migration. The row is the unit of access:
-- nobody can read, change or delete another account's presets, and the policies
-- below are what enforce that rather than the client.

create table if not exists public.plan_studio_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text not null default '',
  type_key text,
  floors integer not null default 1,
  document jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_studio_presets_name_not_blank check (length(btrim(name)) > 0),
  constraint plan_studio_presets_floors_sane check (floors between 1 and 60)
);

comment on table public.plan_studio_presets is
  'Plan Studio drawings saved to an account. One row per preset per user; the drawing itself is the document JSONB.';

create index if not exists plan_studio_presets_user_updated_idx
  on public.plan_studio_presets (user_id, updated_at desc);

alter table public.plan_studio_presets enable row level security;

-- Read: only your own presets.
drop policy if exists plan_studio_presets_select_own on public.plan_studio_presets;
create policy plan_studio_presets_select_own
  on public.plan_studio_presets
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Create: only as yourself. A row claiming another user is rejected here, not
-- merely hidden afterwards.
drop policy if exists plan_studio_presets_insert_own on public.plan_studio_presets;
create policy plan_studio_presets_insert_own
  on public.plan_studio_presets
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists plan_studio_presets_update_own on public.plan_studio_presets;
create policy plan_studio_presets_update_own
  on public.plan_studio_presets
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists plan_studio_presets_delete_own on public.plan_studio_presets;
create policy plan_studio_presets_delete_own
  on public.plan_studio_presets
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- updated_at is the server's clock, so a client cannot claim an edit time.
create or replace function public.plan_studio_presets_touch()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists plan_studio_presets_touch on public.plan_studio_presets;
create trigger plan_studio_presets_touch
  before update on public.plan_studio_presets
  for each row
  execute function public.plan_studio_presets_touch();

-- Anonymous users have no access at all: the browser save stays the guest path.
revoke all on public.plan_studio_presets from anon;
grant select, insert, update, delete on public.plan_studio_presets to authenticated;
