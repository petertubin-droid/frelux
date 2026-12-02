-- =========================================================
-- One free watermarked export per account.
--
-- A visitor who cannot export at all never sees what the document looks like, so
-- the gate converts worse than a taste of it. This grants exactly one free export
-- per account, issued atomically by a security-definer RPC so two tabs cannot
-- both claim it.
--
-- The grant is not an entitlement to a clean document: the export it authorises
-- carries a FRELUX watermark and an upgrade line, which is the whole point of the
-- taste. No authority-layer object is created or modified.
-- =========================================================

create table if not exists public.free_export_grants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  document_id text not null check (length(trim(document_id)) between 1 and 200),
  granted_at timestamptz not null default now()
);

alter table public.free_export_grants enable row level security;
alter table public.free_export_grants force row level security;

drop policy if exists "read own free export grant" on public.free_export_grants;
create policy "read own free export grant"
  on public.free_export_grants
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "admins read free export grants" on public.free_export_grants;
create policy "admins read free export grants"
  on public.free_export_grants
  for select
  to authenticated
  using (public.is_admin());

revoke all on public.free_export_grants from anon;
revoke all on public.free_export_grants from authenticated;
grant select on public.free_export_grants to authenticated;

-- Claim the single free export. Returns true only for the caller that actually
-- inserts the row, so a retry or a second tab gets false and must upgrade.
create or replace function public.claim_free_export(p_document_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_document text := trim(coalesce(p_document_id, ''));
begin
  if v_uid is null then
    return false;
  end if;
  if length(v_document) = 0 or length(v_document) > 200 then
    return false;
  end if;

  insert into public.free_export_grants (user_id, document_id)
  values (v_uid, v_document)
  on conflict (user_id) do nothing;

  return found;
end;
$$;

revoke all on function public.claim_free_export(text) from public;
revoke all on function public.claim_free_export(text) from anon;
grant execute on function public.claim_free_export(text) to authenticated;

comment on function public.claim_free_export(text) is
  'Grants the single free watermarked export for the calling user. True only for the insert that won.';
