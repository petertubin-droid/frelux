-- Promote every material price into the usable book.
--
-- The owner's instruction: every new and existing price is promoted, so the
-- engines, tools and calculators can price from the index without waiting for a
-- verification queue. Promoted is deliberately NOT verified: the row says
-- "promoted", and the evidence classifier still reports it as a reported price,
-- so no surface can call it a verified supplier quotation.
--
-- The prior state is copied to estimation_prices_pre_promotion first, because
-- flipping is_active cannot be undone from the migration alone.
--
-- Rollback: rollback/20261202220000_promote_all_material_prices_rollback.sql

CREATE TABLE IF NOT EXISTS public.estimation_prices_pre_promotion AS
SELECT id, is_active, verification_status
FROM public.estimation_prices
WHERE false;

ALTER TABLE public.estimation_prices_pre_promotion
  ADD COLUMN IF NOT EXISTS snapshot_at timestamptz DEFAULT now();

INSERT INTO public.estimation_prices_pre_promotion
  (id, is_active, verification_status, snapshot_at)
SELECT id, is_active, verification_status, now()
FROM public.estimation_prices
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices_pre_promotion p WHERE p.id = estimation_prices.id
);

ALTER TABLE public.estimation_prices
  ADD COLUMN IF NOT EXISTS promoted_at timestamptz;

-- The status check did not know about promotion, so widen it rather than
-- mislabelling a promoted price as reported or unverified. Verified stays a
-- separate, stronger state that promotion never grants.
ALTER TABLE public.estimation_prices
  DROP CONSTRAINT IF EXISTS estimation_prices_verification_check;
ALTER TABLE public.estimation_prices
  ADD CONSTRAINT estimation_prices_verification_check
  CHECK (
    verification_status IS NULL
    OR verification_status IN ('verified', 'promoted', 'reported', 'unverified', 'flagged')
  );

-- A verified row keeps its verification. Everything else is promoted and active.
UPDATE public.estimation_prices
   SET is_active = true,
       verification_status = 'promoted',
       promoted_at = COALESCE(promoted_at, now()),
       updated_at = now()
 WHERE verification_status IS DISTINCT FROM 'verified';

-- Promote the remaining price types (labour, plant, preliminaries) on the same
-- basis, without downgrading anything already verified.
UPDATE public.estimation_prices
   SET is_active = true,
       promoted_at = COALESCE(promoted_at, now()),
       updated_at = now()
 WHERE verification_status = 'verified'
   AND NOT is_active;

CREATE INDEX IF NOT EXISTS estimation_prices_promoted_idx
  ON public.estimation_prices (market, verification_status, is_active);
