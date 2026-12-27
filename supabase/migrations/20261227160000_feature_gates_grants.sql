-- Paid Features: give the API roles table access to the feature gate tables.
--
-- 20261208120000_feature_gates.sql created feature_gates and feature_gate_prices
-- with row-level security policies but no GRANTs. Since
-- 20260910170000_anon_privilege_cleanup.sql the public schema no longer hands
-- new tables to anon/authenticated by default, so every read failed with
-- "permission denied for table feature_gates": the admin Paid Features page could
-- not load and the site could not read whether a feature is paid.
--
-- The policies are unchanged and still decide who sees and writes what:
--   * read: anyone (nothing here is personal; pages need it to show a price);
--   * write: admins only, via public.is_admin().
-- anon gets SELECT only. TRUNCATE/REFERENCES/TRIGGER are never granted.

grant select on table public.feature_gates to anon, authenticated;
grant select on table public.feature_gate_prices to anon, authenticated;

grant insert, update, delete on table public.feature_gates to authenticated;
grant insert, update, delete on table public.feature_gate_prices to authenticated;
