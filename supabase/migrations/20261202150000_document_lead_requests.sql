-- Anonymous document summary requests, double opt-in.
-- No browser grant at all: rows are written and read by the service role only.
create table if not exists public.document_lead_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (
    length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'
  ),
  document_id text not null check (length(document_id) between 1 and 200),
  document_title text not null check (length(document_title) between 1 and 200),
  summary jsonb not null default '{}'::jsonb,
  token_hash text not null unique check (length(token_hash) = 64),
  ip_hash text not null check (length(ip_hash) = 64),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  confirmed_at timestamptz,
  sent_at timestamptz
);
create index if not exists document_lead_requests_email_idx
  on public.document_lead_requests (email, created_at desc);
create index if not exists document_lead_requests_ip_idx
  on public.document_lead_requests (ip_hash, created_at desc);
alter table public.document_lead_requests enable row level security;
alter table public.document_lead_requests force row level security;
revoke all on public.document_lead_requests from anon, authenticated;
