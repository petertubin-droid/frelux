-- Paid feature gates: what an admin may put behind a price, and the price.
--
-- Three things are gateable to begin with: the building plan presets, the plan
-- editor, and the heavy structural calculators. A gate can be sold two ways, and
-- the admin chooses which: a one-time pass of a fixed number of days, and an
-- ordinary monthly or yearly subscription.
--
-- Every row is seeded disabled. Enabling a feature is an admin action, taken
-- deliberately, and the site is free until then. A feature with no row is free as
-- well, so a missing row can never lock a page.
--
-- Prices live in their own table, one row per feature per market, because a
-- single price in one currency would be wrong in the other 42 markets. There is
-- deliberately no default price row: an unpriced market is told the feature is
-- not for sale there, rather than shown another market's money.

create table if not exists public.feature_gates (
  feature_key text primary key,
  enabled boolean not null default false,
  pass_enabled boolean not null default false,
  pass_days integer not null default 30,
  subscription_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint feature_gates_pass_days_sane check (pass_days between 1 and 3650),
  constraint feature_gates_known_key check (
    feature_key in ('plan_presets', 'plan_editor', 'structural_heavy')
  )
);

comment on table public.feature_gates is
  'Whether a paid feature is switched on, and which ways of paying it offers. Seeded disabled.';

create table if not exists public.feature_gate_prices (
  feature_key text not null references public.feature_gates (feature_key) on delete cascade,
  market text not null,
  currency text not null,
  pass_price numeric not null default 0 check (pass_price >= 0),
  monthly_price numeric not null default 0 check (monthly_price >= 0),
  yearly_price numeric not null default 0 check (yearly_price >= 0),
  updated_at timestamptz not null default now(),
  primary key (feature_key, market),
  constraint feature_gate_prices_market_iso check (market ~ '^[A-Z]{2}$'),
  constraint feature_gate_prices_currency_iso check (currency ~ '^[A-Z]{3}$')
);

comment on table public.feature_gate_prices is
  'Per-market prices for a gated feature. One row per feature per market; no cross-market default.';

alter table public.feature_gates enable row level security;
alter table public.feature_gate_prices enable row level security;

-- Read: anybody, including a signed-out visitor, so a page can decide whether to
-- show a price. Nothing here is personal.
drop policy if exists feature_gates_select_all on public.feature_gates;
create policy feature_gates_select_all
  on public.feature_gates for select using (true);

drop policy if exists feature_gate_prices_select_all on public.feature_gate_prices;
create policy feature_gate_prices_select_all
  on public.feature_gate_prices for select using (true);

-- Write: admins only, through the existing is_admin() helper.
drop policy if exists feature_gates_admin_write on public.feature_gates;
create policy feature_gates_admin_write
  on public.feature_gates for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists feature_gate_prices_admin_write on public.feature_gate_prices;
create policy feature_gate_prices_admin_write
  on public.feature_gate_prices for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed the three features, all off. Idempotent so a re-run cannot switch one on.
insert into public.feature_gates (feature_key, enabled, pass_enabled, pass_days, subscription_enabled)
values
  ('plan_presets', false, false, 30, false),
  ('plan_editor', false, false, 30, false),
  ('structural_heavy', false, false, 30, false)
on conflict (feature_key) do nothing;
