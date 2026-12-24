-- Rollback for 20261224120000_admin_credit_overview_totals.sql.
-- The admin page falls back to summing the latest 100 rows (and says so).
drop function if exists public.admin_credit_overview_totals();
