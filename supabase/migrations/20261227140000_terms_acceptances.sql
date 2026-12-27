-- Records which version of the Terms of Service and Privacy Policy each user
-- accepted, and when, so FRELUX can show proof of consent and ask again when
-- the terms change. Users can add and read only their own rows; admins can
-- read all rows. Rows go with the account (on delete cascade).
create table if not exists public.terms_acceptances (
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  user_agent text check (user_agent is null or char_length(user_agent) <= 500),
  primary key (user_id, terms_version)
);

alter table public.terms_acceptances enable row level security;

drop policy if exists "terms_acceptances_insert_own" on public.terms_acceptances;
create policy "terms_acceptances_insert_own" on public.terms_acceptances
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "terms_acceptances_select_own" on public.terms_acceptances;
create policy "terms_acceptances_select_own" on public.terms_acceptances
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "terms_acceptances_select_admin" on public.terms_acceptances;
create policy "terms_acceptances_select_admin" on public.terms_acceptances
  for select to authenticated using (public.is_admin());

grant select, insert on public.terms_acceptances to authenticated;
