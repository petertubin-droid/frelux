-- Rollback for 20261203090000_us_frame_drywall_rates.sql

DELETE FROM public.market_material_roles
WHERE market = 'US' AND role IN ('timber-stud', 'drywall-board');

DELETE FROM public.market_material_prices
WHERE market = 'US'
  AND material_slug IN ('us-stud-2x4x8', 'us-osb-7-16-4x8', 'us-drywall-1-2-4x8');

DELETE FROM public.estimation_prices p
USING public.estimation_materials m
WHERE p.ref_id = m.id
  AND p.price_type = 'material'
  AND m.slug IN ('us-stud-2x4x8', 'us-osb-7-16-4x8', 'us-drywall-1-2-4x8');

DELETE FROM public.estimation_materials
WHERE slug IN ('us-stud-2x4x8', 'us-osb-7-16-4x8', 'us-drywall-1-2-4x8');
