-- Rollback for 20261227160000_feature_gates_grants.sql.
-- Restores the previous state, in which the API roles cannot read the tables.
revoke select, insert, update, delete on table public.feature_gates from anon, authenticated;
revoke select, insert, update, delete on table public.feature_gate_prices from anon, authenticated;
