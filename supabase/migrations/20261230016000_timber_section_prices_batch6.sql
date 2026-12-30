-- =========================================================
-- Timber sections, batch 6: BE, MY, PH, TR
-- =========================================================
-- Continues 20261230012000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it (none of these three markets carries one today, so
-- the switch-off is a guard only), unsold sections left to the
-- take-off's cross-section fallback. Each section is priced as the
-- nearest size the yard sells: 38-63 mm thick in Belgium,
-- nominal 2 in elsewhere. Per-length prices are divided by the length sold.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('BE', 'MY', 'PH', 'TR')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('BE', 'EUR', 'timber-per-m', 2.71::numeric, 'Martens Hout',
   'https://www.martenshout.be/nl/ons-gamma/hout/sls-hout/sls-geschaafd-38x89-mm',
   'Nearest section sold: SLS geschaafd C24 38 x 89 mm, EUR 2.71 a metre inc btw (from 1 m). Captured 2026-12-30.', 'medium'),
  ('BE', 'EUR', 'timber-50x175-per-m', 5.85::numeric, 'Maxwood',
   'https://maxwood.be/product/constructiehout-douglas-gedrenkt-63x175-verschillende-lengtes/',
   'Nearest section sold: constructiehout epicea C24 groen gedrenkt 63 x 175 mm, EUR 5.85 a running metre inc btw. Captured 2026-12-30.', 'medium'),
  ('BE', 'EUR', 'timber-50x200-per-m', 5.55::numeric, 'Woodtex',
   'https://woodtex.be/ons-aanbod/hout/geimpregneerd-hout-verduurzaamd-hout-voorraad-woodtex/',
   'Nearest section sold: SLS wit geschaafd 38 x 184 mm x 4.8 m, EUR 5.55 a running metre inc btw. Captured 2026-12-30.', 'medium'),
  ('PH', 'PHP', 'timber-50x75-per-m', 163.71::numeric, 'Wilcon Depot',
   'https://shop.wilcon.com.ph/products/building-materials/lumbers.html',
   'Ecofor lumber #2 S4S 2 x 3 x 10 ft, PHP 499 a piece / 3.048 m = PHP 163.71 a metre. Captured 2026-12-30.', 'medium'),
  ('PH', 'PHP', 'timber-per-m', 218.18::numeric, 'Wilcon Depot',
   'https://shop.wilcon.com.ph/products/building-materials/lumbers.html',
   'Ecofor lumber #2 S4S 2 x 4 x 10 ft, PHP 665 a piece / 3.048 m = PHP 218.18 a metre. Captured 2026-12-30.', 'medium'),
  ('PH', 'PHP', 'timber-50x150-per-m', 327.43::numeric, 'Wilcon Depot',
   'https://shop.wilcon.com.ph/ecofor-lumber-2-s4s-2x6x10-041100001337.html',
   'Ecofor lumber #2 S4S 2 x 6 x 10 ft, PHP 998 a piece / 3.048 m = PHP 327.43 a metre. Captured 2026-12-30.', 'medium'),
  ('MY', 'MYR', 'timber-per-m', 8.2::numeric, 'Cheng Huat Hardware (Sentul)',
   'https://www.chenghuatgroup.com.my/showproducts/productid/4090137/cid/463310/turner-wood-2-x-4/',
   'Kayu masak 2 x 4 in, treated and planed, RM 2.50 a foot = RM 8.20 a metre. Captured 2026-12-30.', 'medium'),
  ('TR', 'TRY', 'timber-per-m', 150.48::numeric, 'Ahmet Demirel Ahsap Marketi',
   'https://www.ahmetdemirel.com/magaza/product/yerli-cam-5-10-300-2-sinif-yesil/',
   'Yerli cam kereste 5 x 10 cm x 3 m, 2nd class, green treated, TRY 451.44 a piece inc KDV / 3 m = TRY 150.48 a metre. Untreated imported pine sells far cheaper by the cubic metre, so check locally. Captured 2026-12-30.', 'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 6 (20261230016000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
