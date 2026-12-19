-- Minimal stand-in for the Supabase schema, so the account-notice
-- migration and its test can run against a plain local PostgreSQL:
--   psql -f supabase/tests/account_notices_stub_schema.sql \
--        -f supabase/migrations/20261219180000_account_notices.sql \
--        -f supabase/tests/account_notices_test.sql
-- Do NOT run this file against a Supabase database.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id UUID PRIMARY KEY, email TEXT);
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'system'
    CHECK (category IN ('estimate', 'message', 'marketplace', 'account', 'system')),
  dedupe_key TEXT, title TEXT NOT NULL, body TEXT, href TEXT,
  read_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_notifications_user_dedupe_key
  ON public.user_notifications (user_id, dedupe_key);
CREATE TABLE IF NOT EXISTS public.user_paid_status (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_paid BOOLEAN NOT NULL DEFAULT false, plan TEXT, paid_until TIMESTAMPTZ,
  payment_provider TEXT, provider_customer_id TEXT, updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('earn', 'spend', 'admin_adjust')),
  reason TEXT NOT NULL, reference_id TEXT, balance_after INTEGER NOT NULL,
  metadata JSONB DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.frelux_account_pauses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  reason text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  detected_behaviors text[] NOT NULL DEFAULT '{}',
  risk_level text NOT NULL, risk_score integer NOT NULL,
  paused_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  review_status text NOT NULL DEFAULT 'PENDING_OWNER_REVIEW',
  final_owner_decision text NOT NULL DEFAULT 'PENDING'
    CHECK (final_owner_decision IN ('PENDING','REINSTATE','RESTRICT','TERMINATE')),
  owner_reviewed_at timestamptz, appeal_text text,
  created_date timestamptz NOT NULL DEFAULT now()
);
