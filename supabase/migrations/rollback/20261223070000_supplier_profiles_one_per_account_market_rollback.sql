-- Rollback for 20261223070000_supplier_profiles_one_per_account_market.sql.
-- Removes only the uniqueness rule; no profile data is touched.
DROP INDEX IF EXISTS public.supplier_profiles_user_market_key;
