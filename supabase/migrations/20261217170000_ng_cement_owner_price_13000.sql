-- Owner-set Nigerian cement price: NGN 13,000 per 50 kg bag (2026-12-17).
--
-- Every calculator reads cement from the price book (estimation_prices).
-- This adds the owner's price as the newest active NG row for the two generic
-- cement materials and retires the older active NG rows for them, so the book
-- has one current cement price. Brand items (ng-cement-dangote-..., etc.) keep
-- their own observations and are not touched.
--
-- It also gives two Build-to-Roof materials a price-book entry they lacked
-- (roofing sheet per m2, 6-inch internal block), as reference prices, only
-- when the book has no active NG price for them. NG only: no other market is
-- given a Nigerian figure.

-- 1. Retire the older active NG cement rows.
UPDATE public.estimation_prices p
SET is_active = false,
    updated_at = now()
FROM public.estimation_materials m
WHERE p.ref_id = m.id
  AND m.slug IN ('cement-per-bag', 'cement')
  AND p.market = 'NG'
  AND p.price_type = 'material'
  AND p.is_active = true
  AND p.effective_date < date '2026-12-17';

-- 2. The owner's price.
INSERT INTO public.estimation_prices
  (price_type, ref_id, price, currency, effective_date, notes, is_active,
   price_source, scan_confidence, market, origin, verification_status, supporting_submissions)
SELECT 'material', m.id, 13000, 'NGN', date '2026-12-17',
       'Owner-set cement price: NGN 13,000 per 50 kg bag (2026-12-17). Not independently verified.',
       true, 'owner', 'manual', 'NG', 'manual', 'reported', 1
FROM public.estimation_materials m
WHERE m.slug IN ('cement-per-bag', 'cement')
  AND NOT EXISTS (
    SELECT 1 FROM public.estimation_prices p
    WHERE p.ref_id = m.id AND p.market = 'NG' AND p.price_type = 'material'
      AND p.effective_date = date '2026-12-17'
  );

-- 3. Build-to-Roof materials that had no price-book entry.
INSERT INTO public.estimation_materials
  (name, slug, category, description, notes, effective_date, is_active, sort_order, last_updated_via)
VALUES
  ('Roofing sheet (per m2)', 'roofing-sheet-per-m2', 'roofing',
   'Roofing sheet priced per square metre of roof covering, used by Build-to-Roof for m2-sold coverings.',
   'Reference price NGN 6,500 per m2 (Build-to-Roof reference figure). Replace with a supplier quote.',
   date '2026-12-17', true, 120, 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.estimation_prices
  (price_type, ref_id, price, currency, effective_date, notes, is_active,
   price_source, scan_confidence, market, origin, verification_status, supporting_submissions)
SELECT 'material', m.id, v.price, 'NGN', date '2026-12-17', v.notes,
       true, 'FRELUX reference price 2026-12 (indicative; replace with your supplier quote)',
       'manual', 'NG', 'reference', 'unverified', 0
FROM (VALUES
  ('roofing-sheet-per-m2', 6500.00, 'Reference roofing sheet price per m2 for Build-to-Roof.'),
  ('ng-block-6in', 700.00, 'Reference 6-inch internal block price per piece for Build-to-Roof.')
) AS v(slug, price, notes)
JOIN public.estimation_materials m ON m.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices p
  WHERE p.ref_id = m.id AND p.market = 'NG' AND p.price_type = 'material'
    AND p.is_active = true
);
