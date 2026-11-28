-- =========================================================
-- SPECIALTY ENGINE MATERIALS: GUTTER PER METRE (2026-11-23)
--
-- gutter-per-meter is priced per linear metre of gutter material. Two rows are
-- stated per metre by the supplier (IN, and NG already); the others are a
-- stock length divided by its length, with the length named in the note so the
-- arithmetic is checkable.
-- =========================================================

INSERT INTO public.estimation_prices
  (ref_id, market, currency, price, price_type, scan_confidence, price_source, source_url, is_active, effective_date)
SELECT m.id, v.market, v.currency, v.price, 'material', 'manual', v.price_source, v.source_url, true, DATE '2026-11-23'
FROM (VALUES
  ('gutter-per-meter', 'IN', 'INR', 225.00,
   'IndiaMART: PVC gutter system quoted at INR 225 per metre (a 3 m length listed at INR 185 per piece elsewhere in the same category).',
   'https://dir.indiamart.com/impcat/gutter-system.html'),
  ('gutter-per-meter', 'AU', 'AUD', 15.71,
   'Bunnings AU: COLORBOND steel 0.42 x 115 mm x 3.0 m quad gutter, AUD 47.12 per length, which is AUD 15.71 per metre.',
   'https://www.bunnings.com.au/colorbond-steel-0-42-x-115mm-x-3-0m-quad-gutter-classic-cream_p4790385'),
  ('gutter-per-meter', 'ZA', 'ZAR', 59.75,
   'Toolhome ZA: SOUTHPRO PVC gutter D-shape 4.0 m, ZAR 239, which is ZAR 59.75 per metre.',
   'https://toolhome.co.za/products/pvc-gutter-d-shape-40m'),
  ('gutter-per-meter', 'FR', 'EUR', 3.75,
   'Leroy Merlin FR: gouttiere demi-ronde PVC, L 2 m, GIRPI, EUR 7.49 per length, which is EUR 3.75 per metre.',
   'https://www.leroymerlin.fr/produits/materiaux/evacuation-et-traitement-des-eaux/gouttiere-et-descente/gouttiere/gouttiere-pvc-sable-p.html')
) AS v(slug, market, currency, price, price_source, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices p
  WHERE p.ref_id = m.id AND p.market = v.market AND p.is_active AND p.price > 0
);
