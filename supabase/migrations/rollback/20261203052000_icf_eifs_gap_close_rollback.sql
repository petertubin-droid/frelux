DELETE FROM public.market_material_roles
WHERE (market, role) IN (('AU', 'icf-concrete'), ('AU', 'icf-form-block'), ('GB', 'eifs-primer'));

DELETE FROM public.estimation_prices p
USING public.estimation_materials m
WHERE p.ref_id = m.id
  AND m.slug IN ('au-icf-concrete', 'gb-eifs-primer')
  AND p.effective_date IN ('2026-11-29', '2026-12-03');

DELETE FROM public.estimation_materials
WHERE slug IN ('au-icf-concrete', 'au-icf-form-block');

UPDATE public.estimation_materials
SET description = 'Primer applied to the substrate before the EIFS basecoat; no single product is fixed yet.',
    notes = 'No price: registered as a search source so the scanner stages candidates for review (2026-11-19).'
WHERE slug = 'gb-eifs-primer';
