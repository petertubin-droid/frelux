-- Keep price history separated by country market as prices are globalized.
ALTER TABLE public.estimation_price_history
  ADD COLUMN IF NOT EXISTS market text NOT NULL DEFAULT 'NG'
  REFERENCES public.market_profiles(country_code) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_est_price_history_market_ref
  ON public.estimation_price_history (market, price_type, ref_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_estimation_price_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.price IS DISTINCT FROM OLD.price THEN
    INSERT INTO public.estimation_price_history
      (price_type, ref_id, market, old_price, new_price, currency, changed_by)
    VALUES
      (NEW.price_type, NEW.ref_id, NEW.market, OLD.price, NEW.price, NEW.currency, auth.uid());
  END IF;
  RETURN NEW;
END;
$$;
