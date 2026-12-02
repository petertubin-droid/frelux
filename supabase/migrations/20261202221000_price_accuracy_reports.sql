-- "Is this price accurate?" reports from the price index.
--
-- Every promoted price is a claim someone can check against a shop, and the
-- person standing in the merchant is the cheapest verification the platform
-- has. A visitor can say a row is right, too high or too low, optionally with
-- the price they actually saw. A report never changes a price on its own: it
-- queues a correction for review, so one bad submission cannot rewrite a market.
--
-- Rollback: rollback/20261202221000_price_accuracy_reports_rollback.sql

CREATE TABLE IF NOT EXISTS public.price_accuracy_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_id uuid REFERENCES public.estimation_prices(id) ON DELETE SET NULL,
  material_id uuid REFERENCES public.estimation_materials(id) ON DELETE SET NULL,
  material_name text NOT NULL,
  market text,
  currency text,
  listed_price numeric,
  verdict text NOT NULL CHECK (verdict IN ('accurate', 'too_high', 'too_low')),
  corrected_price numeric CHECK (corrected_price IS NULL OR corrected_price > 0),
  note text,
  source_url text,
  reporter_id uuid,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.price_accuracy_reports ENABLE ROW LEVEL SECURITY;

-- Anyone may file a report; nobody may read the queue without the service role.
DROP POLICY IF EXISTS "price reports are open to submissions" ON public.price_accuracy_reports;
CREATE POLICY "price reports are open to submissions"
  ON public.price_accuracy_reports
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (verdict IN ('accurate', 'too_high', 'too_low'));

CREATE INDEX IF NOT EXISTS price_accuracy_reports_open_idx
  ON public.price_accuracy_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS price_accuracy_reports_price_idx
  ON public.price_accuracy_reports (price_id);
