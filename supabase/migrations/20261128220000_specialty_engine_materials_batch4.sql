-- =========================================================
-- SPECIALTY ENGINE MATERIALS: FOURTH MARKET BATCH (2026-11-23)
--
-- Gutter bracket in the two markets where the listing carried a clean
-- per-piece figure this round. Pack-priced listings (Screwfix 10-pack,
-- Rona 4-pack) were left out rather than divided, because the snippets did
-- not state the pack price.
-- =========================================================

INSERT INTO public.estimation_prices
  (ref_id, market, currency, price, price_type, scan_confidence, price_source, source_url, is_active, effective_date)
SELECT m.id, v.market, v.currency, v.price, 'material', 'manual', v.price_source, v.source_url, true, DATE '2026-11-23'
FROM (VALUES
  ('gutter-bracket-per-piece', 'DE', 'EUR', 3.95,
   'Hornbach DE: Marley Rinnenhalter Kunststoff halbrund, NW 100 mm, EUR 3.95 per piece (art. 211530).',
   'https://www.hornbach.de/p/marley-rinnenhalter-kunststoff-halbrund-fenstergrau-ral-7040-nw-100-mm/211530/'),
  ('gutter-bracket-per-piece', 'FR', 'EUR', 3.89,
   'Leroy Merlin FR: crochet bandeau PVC pour gouttiere developpe 33, beige, EUR 3.89 each (gris same price).',
   'https://www.leroymerlin.fr/produits/materiaux/evacuation-et-traitement-des-eaux/crochet-de-gouttiere/crochet-gouttiere-pvc/')
) AS v(slug, market, currency, price, price_source, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices p
  WHERE p.ref_id = m.id AND p.market = v.market AND p.is_active AND p.price > 0
);
