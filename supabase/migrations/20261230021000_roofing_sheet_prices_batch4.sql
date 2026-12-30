-- =========================================================
-- Roofing sheet prices, batch 4: BE, DK, NO, FI
-- =========================================================
-- Same pattern as batch 1: one real merchant page per market replaces the
-- FX placeholder taken from the live NG book. `roofing-sheet-per-piece` is a
-- 1.5 m2 reference panel (ROOFING_SHEET_PRICE_REFERENCE_M2), so each capture
-- is a price per m2 multiplied by 1.5; the per-m2 price is stored too.
-- FX placeholders are switched off, never deleted.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'roofing-sheet-per-piece' and p.price_type = 'material'
  and p.is_active and p.market in ('BE', 'DK', 'NO', 'FI')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('BE', 'EUR', 28.09::numeric, 'Brico',
   'https://www.brico.be/nl/bouwmaterialen/dak-dakbedekking/golfplaten-nokstukken-dakplaat-accessoires/golfplaten/scala-plastics-easy-tile-dakplaat-metaal-0-4mm-118x94cm/10715720',
   'Scala Plastics Easy Tile dakplaat metaal 0.4 mm, 118 x 94 cm, EUR 31.99 the sheet, 1.139 m2 cover, EUR 28.09 per m2 as listed. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 140.7::numeric, 'Bauhaus',
   'https://www.bauhaus.dk/rias-trapezplade-stal-teglrod-2000-x-906-x-0-40-mm',
   'Rias trapezplade stal teglrod 0.40 mm, 2000 x 906 mm, DKK 254.95 / 1.812 m2 of sheet = DKK 140.70 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'medium'),
  ('NO', 'NOK', 399.0::numeric, 'Byggmakker',
   'https://www.byggmakker.no/produkt/takplate-ambassador-0440-sort/7331675021391',
   'ArcelorMittal Ambassador takplate 0.5 mm sort, 440 mm module, 1000 mm working width, NOK 175.56 the piece / 0.44 m2 cover = NOK 399.00 per m2 (tile-profile steel). Captured 2026-12-30.', 'medium'),
  ('FI', 'EUR', 17.78::numeric, 'Bauhaus',
   'https://www.bauhaus.fi/kattopelti-jl-20-r-janla-1100-x-2500-mm-eri-vareja',
   'Kattopelti JL 20 R JanLa 0.45 mm musta, 1100 x 2500 mm, EUR 48.90 / 2.75 m2 of sheet = EUR 17.78 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'medium')
), rows(market, currency, slug, price, sale_unit, supplier, url, note, confidence) as (
  select market, currency, 'roofing-sheet-per-piece', round(per_m2 * 1.5, 2), 'sheet', supplier, url,
         note || ' Stored per 1.5 m2 reference panel.', confidence from capture
  union all
  select market, currency, 'roofing-sheet-per-m2', per_m2, 'm2', supplier, url, note, confidence from capture
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, r.price, r.currency, r.market, date '2026-12-30', true,
  'manual', 'retail', r.sale_unit, r.supplier, r.url, r.supplier || ': ' || r.note,
  'Roofing sheet prices batch 4 (20261230021000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
