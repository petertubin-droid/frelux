-- =========================================================
-- Roof coverings, batch 3: concrete tile in ES, IT, NL, BE, PT,
-- PL, AT and AU
-- =========================================================
-- Same rules as batches 1-2: one retailer page per figure, captured
-- 2026-12-29, stored 'unverified'; shelf prices including VAT/GST,
-- single-tile price (volume breaks noted, not used). Only concrete
-- tile is priced here; shingles and slate are not normal new-build
-- coverings in these markets and stay unpriced.
-- Australia: the only per-tile listing is a Melbourne supplier that
-- also sells for new builds; marked low confidence because Australian
-- tiles lay at about 9 a m2, not the 10 the take-off assumes.
-- =========================================================

begin;

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('ES', 'EUR', 'concrete-roof-tile-per-piece', 1.52::numeric, 'Borja La Casa de los Tejados (Madrid)',
   'https://borja.com/producto/teja-hormigon-gredos/',
   'BMI teja de hormigón Gredos 420 x 331 mm, 10.5 a m2, EUR 1.52 IVA incluido (EUR 1.26 base). Captured 2026-12-29.', 'medium'),
  ('IT', 'EUR', 'concrete-roof-tile-per-piece', 2.95::numeric, 'Edilizia 80',
   'https://areaclienti.edilizia80.com/coperture-cemento/8253-WIERER-0001147',
   'BMI Wierer Doppia Romana tegola in cemento, EUR 2.95 IVA inclusa (EUR 2.42 ex IVA) al pezzo. Edilcommerce lists EUR 2.87. Captured 2026-12-29.', 'medium'),
  ('NL', 'EUR', 'concrete-roof-tile-per-piece', 1.20::numeric, 'Dakpandirect',
   'https://dakpandirect.nl/collections/dakpannen-hulpstukken-beton/beton',
   'Monier Sneldek Novo+ betonpan, 10.5 a m2, EUR 1.20 per stuk. Goedkope-dakpannen lists EUR 1.25. Captured 2026-12-29.', 'medium'),
  ('BE', 'EUR', 'concrete-roof-tile-per-piece', 1.50::numeric, 'André Celis',
   'https://andrecelis.be/andrecelis_nl/sneldek-pan-novo-zwart-10-stk-m-nieuw-mon-66900.html',
   'BMI Monier Sneldek Classic betonpan, 9.7-11.3 a m2, EUR 1.50 incl BTW (EUR 1.24 excl) per stuk. Captured 2026-12-29.', 'medium'),
  ('PT', 'EUR', 'concrete-roof-tile-per-piece', 2.13::numeric, 'Bricobutikk',
   'https://www.bricobutikk.pt/products/telha-cimento-plana-evolution-bmi',
   'BMI telha cimento Plana Evolution 420 x 333 mm, 10.5 a m2, EUR 2.13 each, sold by the pallet. Celestino Caetano lists a basic concrete tile at EUR 2.00. Captured 2026-12-29.', 'medium'),
  ('PL', 'PLN', 'concrete-roof-tile-per-piece', 6.83::numeric, 'Sewera Polska Chemia',
   'https://sklep.sewera.pl/dachowka-betonowa-podstawowa-teviva-cisar-grafitowa-braas-p11997',
   'Braas Teviva Cisar dachówka betonowa 330 x 420 mm, 9.8-10.7 a m2, PLN 6.83 brutto (5.55 netto) per szt. Braas 2026 trade list: Bałtycka PLN 5.76 netto. Captured 2026-12-29.', 'medium'),
  ('AT', 'EUR', 'concrete-roof-tile-per-piece', 4.26::numeric, 'baustoffshop.at',
   'https://www.baustoffshop.at/BRAMAC-Montero-X-NOVO-Dachstein-1-1',
   'Bramac Montero X Novo Dachstein, EUR 4.26 inkl 20% USt per Stück; EUR 3.32 from 1,240 pieces. Bramac Markant on sale at EUR 2.51 elsewhere. Captured 2026-12-29.', 'medium'),
  ('AU', 'AUD', 'concrete-roof-tile-per-piece', 6.00::numeric, 'Singh Roofing Supplies (Melbourne)',
   'https://singhroofingsupplies.com.au/product/bristile-new-tile',
   'Bristile New Tile concrete roof tile 335 x 440 mm, about 9 a m2, AUD 6.00 inc GST per tile, sold for repairs and new builds. Single supplier; confirm with a merchant quote.', 'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-29', true,
  'manual', 'retail', 'each', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Roof covering batch 3 (20261230002000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
