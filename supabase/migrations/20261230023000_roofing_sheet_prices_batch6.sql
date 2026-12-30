-- =========================================================
-- Roofing sheet prices, batch 6: PK, EG, TH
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
  and p.is_active and p.market in ('PK', 'EG', 'TH')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('PK', 'PKR', 2744.79::numeric, 'Zodiac Build Mart',
   'https://zodicbuiltmart.com/products/corrugated-roofing-sheet',
   'Corrugated roofing sheet 28 gauge, PKR 255 per sq ft (indicative Lahore rate, updated 2026-12-08) x 10.764 = PKR 2,744.79 per m2. Captured 2026-12-30.', 'low'),
  ('EG', 'EGP', 274.83::numeric, 'Elsabtiya Steel',
   'https://elsabtiya.com/product-category/%d8%ad%d8%af%d9%8a%d8%af/%d8%a3%d9%84%d9%88%d8%a7%d8%ad-%d8%ad%d8%af%d9%8a%d8%af-steel-sheets/corrugated-sheets/',
   'Galvanised corrugated sheet 0.5 mm, 1.03 x 2.5 m, EGP 707.70 / 2.575 m2 of sheet = EGP 274.83 per m2 (sheet area, not net cover); the seller reprices with the dollar rate. Captured 2026-12-30.', 'low'),
  ('TH', 'THB', 118.42::numeric, 'Thai Watsadu',
   'https://www.thaiwatsadu.com/th/product/%E0%B9%80%E0%B8%A1%E0%B8%97%E0%B8%B1%E0%B8%A5%E0%B8%8A%E0%B8%B5%E0%B8%97-%E0%B8%AB%E0%B8%99%E0%B8%B2-030-%E0%B8%A1%E0%B8%A1-%E0%B8%A5%E0%B8%AD%E0%B8%99-760-CS-%E0%B8%AA%E0%B8%B5%E0%B9%80%E0%B8%97%E0%B8%B2-%28%E0%B8%95%E0%B8%B1%E0%B8%94%E0%B8%82%E0%B8%B2%E0%B8%A2%E0%B9%80%E0%B8%9B%E0%B9%87%E0%B8%99%E0%B9%80%E0%B8%A1%E0%B8%95%E0%B8%A3%29-60426938',
   'CS metal sheet 0.30 mm, 760 profile, THB 90 per metre cut to length, 760 mm cover = THB 118.42 per m2 of cover. Captured 2026-12-30.', 'medium')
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
  'Roofing sheet prices batch 6 (20261230023000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
