-- =========================================================
-- Roofing sheet prices, batch 3: ES, IT, PL, SE, NL, AT, NZ, PT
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
  and p.is_active and p.market in ('ES', 'IT', 'PL', 'SE', 'NL', 'AT', 'NZ', 'PT')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('ES', 'EUR', 18.11::numeric, 'ManoMano',
   'https://www.manomano.es/p/chapa-grecada-de-acero-galvanizado-lacado-90025-90872590?model_id=96707109',
   'Chapa grecada acero galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30.', 'medium'),
  ('IT', 'EUR', 18.27::numeric, 'Taliani Ferro Shop',
   'https://talianiferroshop.com/en/products/lamiera-grecata-da-copertura-740-1000-mm-greca-h-38-mm-spessore-0-6mm',
   'Lamiera grecata da copertura 0.6 mm, 740 x 1000 mm, EUR 13.52 IVA inclusa / 0.74 m2 of sheet = EUR 18.27 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'low'),
  ('PL', 'PLN', 35.08::numeric, 'Castorama',
   'https://www.castorama.pl/blacha-trapezowa-tr18-1140-x-2000-mm-ocynkowana/5902431502717_CAPL.prd',
   'Blacha trapezowa TR18 ocynkowana 0.5 mm, 1140 x 2000 mm, PLN 79.98 the sheet, PLN 35.08 per m2 as listed (sheet area). Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 159.0::numeric, 'Bauhaus',
   'https://www.bauhaus.se/plattak-areco-tp18-takplat-svart-1070x2500x0-40mm',
   'Areco TP18 takplat svart 0.40 mm, 1070 x 2500 mm, SEK 425.32 the sheet, comparison price SEK 159.00 per m2 as listed. Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 12.04::numeric, 'Handelsonderneming Berg',
   'https://www.ho-berg.nl/assortiment/dak-en-wand/damwandplaten/damwandplaten-antraciet-1e-keus',
   'Damwandplaat 35/1035 antraciet 0.50 mm 1e keus, EUR 9.95 per m2 excl. BTW, plus 21 pct BTW = EUR 12.04 per m2; one-off lot, so check stock. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 12.46::numeric, 'Bauhaus',
   'https://www.bauhaus.at/stahlplatten/metdach-dachblech-wellblech/p/28737656',
   'Metdach Dachblech Wellblech 76/18 0.4 mm anthrazit, 250 x 88.3 cm, EUR 27.50 the sheet, EUR 12.46 per m2 as listed (sheet area). Captured 2026-12-30.', 'medium'),
  ('NZ', 'NZD', 29.07::numeric, 'Bunnings',
   'https://www.bunnings.co.nz/armorsteel-845-x-0-4mm-zinc-corrugate-roofing-steel_p0065123',
   'Armorsteel zinc corrugate 845 mm x 0.4 mm, NZD 22.15 per lineal metre; 762 mm cover assumed = NZD 29.07 per m2 of cover. Captured 2026-12-30.', 'low'),
  ('PT', 'EUR', 18.11::numeric, 'Leroy Merlin',
   'https://www.leroymerlin.pt/produtos/chapa-canelada-aco-galvanizado-lacado-900-25-cinzento-antracite-ral-7016-0-5mm-x-90cm-x-200cm-94810417.html',
   'Chapa canelada aco galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30.', 'medium')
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
  'Roofing sheet prices batch 3 (20261230020000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
