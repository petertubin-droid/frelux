-- =========================================================
-- SPECIALTY ENGINE MATERIALS: DOWNPIPE IN DE/FR/IT (2026-11-23)
--
-- Downpipe is priced per stock length, so the length is named in every source
-- note. A 2.8 m French length and a 3 m German one are not interchangeable at
-- the same number.
-- =========================================================

INSERT INTO public.estimation_prices
  (ref_id, market, currency, price, price_type, scan_confidence, price_source, source_url, is_active, effective_date)
SELECT m.id, v.market, v.currency, v.price, 'material', 'manual', v.price_source, v.source_url, true, DATE '2026-11-23'
FROM (VALUES
  ('downpipe-per-piece', 'DE', 'EUR', 22.95,
   'Hornbach DE: Marley Fallrohr Kunststoff rund, RAL 9016, Ø 75 mm, L 3000 mm, EUR 22.95 per length (art. 5919528).',
   'https://www.hornbach.de/p/marley-fallrohr-kunststoff-rund-verkehrsweiss-ral-9016-o-75-mm-l-3000-mm/5919528/'),
  ('downpipe-per-piece', 'FR', 'EUR', 12.90,
   'Leroy Merlin FR: tuyau de descente PVC sable Ø 80 mm, L 2.8 m GIRPI, EUR 12.90 per length (4 m length EUR 16.90).',
   'https://www.leroymerlin.fr/produits/materiaux/evacuation-et-traitement-des-eaux/descente-de-gouttiere/descente-de-gouttiere-pvc/'),
  ('downpipe-per-piece', 'IT', 'EUR', 13.99,
   'Leroy Merlin IT: tubo pluviale in PVC marrone, L 3 m, Ø 80 mm, EUR 13.99 per length.',
   'https://www.leroymerlin.it/prodotti/edilizia/grondaie-canaline-e-pozzetti/grondaie-e-pluviali/tubo-pvc-marrone-p.html')
) AS v(slug, market, currency, price, price_source, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices p
  WHERE p.ref_id = m.id AND p.market = v.market AND p.is_active AND p.price > 0
);
