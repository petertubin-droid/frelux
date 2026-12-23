-- One supplier profile per account per market (Owner-approved, site-wide batch S24c).
--
-- The marketplace Supplier Portal deliberately files one profile per account
-- per market, so a per-account rule would break multi-market suppliers. This
-- adds the per-account-per-market rule instead.
--
-- Safety: nothing is deleted or merged. If any account already holds two or
-- more profiles in the same market, the unique index is NOT created and the
-- duplicates are reported with a NOTICE, so a person can review them first.
-- Re-running this migration's DO block after cleanup creates the index.
-- Rows with no user_id (seeded / directory-only suppliers) are exempt.
-- market_code is compared upper-cased: the Portal writes "NG", older rows may
-- not.
DO $$
DECLARE
  dup_groups integer;
BEGIN
  SELECT count(*) INTO dup_groups
  FROM (
    SELECT 1
    FROM public.supplier_profiles
    WHERE user_id IS NOT NULL
    GROUP BY user_id, upper(market_code)
    HAVING count(*) > 1
  ) d;

  IF dup_groups > 0 THEN
    RAISE NOTICE
      'supplier_profiles: % account/market pair(s) already have more than one profile; unique index supplier_profiles_user_market_key NOT created. Review these rows, then re-run this block.',
      dup_groups;
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS supplier_profiles_user_market_key
      ON public.supplier_profiles (user_id, upper(market_code))
      WHERE user_id IS NOT NULL;
  END IF;
END
$$;
