-- Rollback: remove the roof covering price-book items, only where no price
-- row has been entered against them.
DELETE FROM estimation_materials m
WHERE m.slug IN (
  'asphalt-shingle-per-bundle',
  'concrete-roof-tile-per-piece',
  'natural-slate-per-piece',
  'stone-coated-tile-per-piece'
)
AND NOT EXISTS (
  SELECT 1 FROM estimation_prices p
  WHERE p.price_type = 'material' AND p.ref_id = m.id
);
