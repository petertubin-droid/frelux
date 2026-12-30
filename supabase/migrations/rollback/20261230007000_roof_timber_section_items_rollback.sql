-- Rollback: remove the roof timber section items, only where no price row has
-- been entered against them. 'timber-per-m' (50 x 100 mm) is untouched.
DELETE FROM estimation_materials m
WHERE m.slug IN (
  'timber-50x75-per-m',
  'timber-50x150-per-m',
  'timber-50x175-per-m',
  'timber-50x200-per-m',
  'timber-50x225-per-m',
  'timber-75x200-per-m',
  'timber-75x225-per-m'
)
AND NOT EXISTS (
  SELECT 1 FROM estimation_prices p
  WHERE p.price_type = 'material' AND p.ref_id = m.id
);
