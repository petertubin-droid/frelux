-- Rollback for 20261217170000_ng_cement_owner_price_13000.sql

DELETE FROM public.estimation_prices p
USING public.estimation_materials m
WHERE p.ref_id = m.id
  AND m.slug IN ('cement-per-bag', 'cement', 'roofing-sheet-per-m2', 'ng-block-6in')
  AND p.market = 'NG'
  AND p.price_type = 'material'
  AND p.effective_date = date '2026-12-17';

-- Re-activate the newest earlier NG row for each cement material.
UPDATE public.estimation_prices p
SET is_active = true, updated_at = now()
WHERE p.id IN (
  SELECT DISTINCT ON (p2.ref_id) p2.id
  FROM public.estimation_prices p2
  JOIN public.estimation_materials m ON m.id = p2.ref_id
  WHERE m.slug IN ('cement-per-bag', 'cement')
    AND p2.market = 'NG' AND p2.price_type = 'material'
  ORDER BY p2.ref_id, p2.effective_date DESC
);

DELETE FROM public.estimation_materials m
WHERE m.slug = 'roofing-sheet-per-m2'
  AND NOT EXISTS (SELECT 1 FROM public.estimation_prices p WHERE p.ref_id = m.id);
