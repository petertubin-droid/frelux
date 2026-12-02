-- =========================================================
-- Document leads: the email a free visitor asks for.
--
-- A visitor who cannot export still wants the numbers in their inbox, and that
-- address is worth having. The row is written by the visitor's own token and the
-- email is sent only by a server-side lookup of that row, so the browser can
-- never choose a recipient.
-- =========================================================

create table if not exists public.document_leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (
    length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'
  ),
  document_id text not null check (length(document_id) between 1 and 200),
  document_title text not null check (length(document_title) between 1 and 200),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists document_leads_user_created_idx
  on public.document_leads (user_id, created_at desc);

alter table public.document_leads enable row level security;
alter table public.document_leads force row level security;

-- A visitor may create a lead only for themselves, and may read only their own.
drop policy if exists "insert own document leads" on public.document_leads;
create policy "insert own document leads" on public.document_leads
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "read own document leads" on public.document_leads;
create policy "read own document leads" on public.document_leads
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "admins read document leads" on public.document_leads;
create policy "admins read document leads" on public.document_leads
  for select to authenticated
  using (public.is_admin());

revoke all on public.document_leads from anon;
revoke all on public.document_leads from authenticated;
grant select, insert on public.document_leads to authenticated;
