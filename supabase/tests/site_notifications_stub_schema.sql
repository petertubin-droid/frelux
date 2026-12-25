-- Minimal stand-in for the Supabase schema, so the site-notification
-- migration and its test can run against a plain local PostgreSQL:
--   psql -f supabase/tests/site_notifications_stub_schema.sql \
--        -f supabase/migrations/20261120100000_release_notices.sql \
--        -f supabase/migrations/20261225090000_site_notification_automations.sql \
--        -f supabase/tests/site_notifications_test.sql
-- Do NOT run this file against a Supabase database.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
-- auth.uid() reads the signed-in user the test sets with set_config.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::UUID;
$$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
CREATE TABLE IF NOT EXISTS public.profiles (id UUID PRIMARY KEY, role TEXT NOT NULL DEFAULT 'user');
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
CREATE TABLE IF NOT EXISTS public.product_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'feature'
    CHECK (category IN ('feature', 'improvement', 'fix', 'security')),
  product_area TEXT, link_path TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.market_material_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  market TEXT NOT NULL, market_name TEXT, material_slug TEXT NOT NULL,
  product_name TEXT, current_price NUMERIC
);
CREATE TABLE IF NOT EXISTS public.material_price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'x',
  old_price NUMERIC, new_price NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
