-- =========================================================
-- Project Pass: a one-time, time-boxed entitlement.
--
-- Homeowners build once every few years and resent another subscription, so the
-- pass grants full document rights for 7 or 30 days without a recurring charge.
-- Like document_print_passes, a pass is a row only the service role can write,
-- created after project-pass has verified a real payment. Users may read their
-- own passes and can never mint one.
--
-- Touches no authority-layer object: it references the existing is_admin()
-- helper for the admin read policy and changes nothing about it.
-- =========================================================

create table if not exists public.project_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  days integer not null check (days in (7, 30)),
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  usd_amount numeric(10, 2) not null check (usd_amount > 0),
  gateway text not null check (gateway in ('paystack', 'flutterwave', 'nowpayments', 'btcpay')),
  provider_reference text not null check (length(trim(provider_reference)) between 4 and 200),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- One payment grants one pass: a reference cannot be replayed.
create unique index if not exists project_passes_reference_key
  on public.project_passes (provider_reference);

-- Entitlement is "the latest unexpired row", so history is kept and a renewal
-- simply adds a row that extends the window.
create index if not exists project_passes_user_expiry_idx
  on public.project_passes (user_id, expires_at desc);

alter table public.project_passes enable row level security;
alter table public.project_passes force row level security;

drop policy if exists "read own project passes" on public.project_passes;
create policy "read own project passes"
  on public.project_passes
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "admins read project passes" on public.project_passes;
create policy "admins read project passes"
  on public.project_passes
  for select
  to authenticated
  using (public.is_admin());

-- No INSERT/UPDATE/DELETE policy on purpose: with RLS forced, only the service
-- role can grant a pass.

revoke all on public.project_passes from anon;
revoke all on public.project_passes from authenticated;
grant select on public.project_passes to authenticated;
