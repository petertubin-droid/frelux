-- =========================================================
-- Roof coverings, batch 5: TZ, PH, MY, BR, MX, TR
-- =========================================================
-- Same rules as batches 1-4: one retailer page per figure, captured
-- 2026-12-29, stored 'unverified'; shelf prices as listed.
-- Stone-coated panels in TZ and PH are the 1340 x 420 mm size (about
-- 0.48 m2 laid); the take-off assumes 0.44 m2, so counts run ~8% high.
-- Turkey's shingle pack covers 2.56 m2; the take-off's bundle is
-- 3.1 m2, so the stored price is scaled to a 3.1 m2 bundle
-- (TRY 1,498.20 x 3.1 / 2.56 = TRY 1,814.25) and marked low confidence.
-- Côte d'Ivoire: no listing clearly identifies a stone-coated tile,
-- so it stays unpriced.
-- =========================================================

begin;

with capture(market, currency, slug, price, sale_unit, supplier, url, note, confidence) as (values
  ('TZ', 'TZS', 'stone-coated-tile-per-piece', 25700::numeric, 'piece', 'ALAF Limited',
   'https://shop.alaf.co.tz/roofing-solutions/stone-coated-roofing-tiles.html',
   'Lifestile stone-coated steel roofing tile, TZS 25,700 per piece. Tunzaa lists a 1340 x 420 mm shake tile at TZS 22,000. Captured 2026-12-29.', 'medium'),
  ('PH', 'PHP', 'stone-coated-tile-per-piece', 400::numeric, 'piece', 'Wilcon Depot',
   'https://shop.wilcon.com.ph/stone-coated-metal-roof-tile-4869.html',
   'P.Tech Roman stone-coated metal roof tile 0.4 x 420 x 1300 mm, PHP 400 per pc. ISHI Dento panel PHP 250; SCM distributor price PHP 290. Captured 2026-12-29.', 'medium'),
  ('MY', 'MYR', 'concrete-roof-tile-per-piece', 3.30::numeric, 'each', 'The Roof Shop (Petaling Jaya)',
   'https://buildingmaterials.com.my/products/details/local-concrete-roof-tile---monier-elabana-29447',
   'Monier Elabana local concrete roof tile, RM 3.30 each (quote-based seller). Monier Nordica RM 2.60. Captured 2026-12-29.', 'medium'),
  ('BR', 'BRL', 'concrete-roof-tile-per-piece', 4.99::numeric, 'each', 'Tumelero (Porto Alegre)',
   'https://www.tumelero.com.br/telha-de-concreto-double-s-orlandin-cinza-perola/p',
   'Orlandin Double-S telha de concreto 42 x 33 cm, 10.4 a m2, BRL 4.99 per un. G-Haus lists Orlandin Plana at BRL 4.55. Captured 2026-12-29.', 'medium'),
  ('MX', 'MXN', 'asphalt-shingle-per-bundle', 769::numeric, 'bundle', 'The Home Depot México',
   'https://www.homedepot.com.mx/b/materiales-de-construccion/recubrimientos-para-techo/tejas',
   'Owens Corning Supreme teja asfáltica 30.5 x 91.4 cm, MXN 769 per bundle (about 3.1 m2). Duration pallet of 39 bundles MXN 39,139 (~MXN 1,004 a bundle). Captured 2026-12-29.', 'medium'),
  ('TR', 'TRY', 'asphalt-shingle-per-bundle', 1814.25::numeric, 'bundle', 'Flextab (Istanbul)',
   'https://www.flextab.com.tr/urun/shingle',
   'Bitumen shingle pack TRY 1,498.20 covering 2.56 m2 (17 pieces), scaled to a 3.1 m2 bundle. Single source; confirm with a supplier quote.', 'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-29', true,
  'manual', 'retail', c.sale_unit, c.supplier, c.url, c.supplier || ': ' || c.note,
  'Roof covering batch 5 (20261230004000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
