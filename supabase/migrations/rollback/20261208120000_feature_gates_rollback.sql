-- Rollback for the paid feature gates.
--
-- Dropping the prices first, because they reference the gates. Both tables are
-- configuration, not user data: no account, pass or purchase is stored here, so
-- dropping them cannot destroy a visitor's access record.
drop table if exists public.feature_gate_prices;
drop table if exists public.feature_gates;
