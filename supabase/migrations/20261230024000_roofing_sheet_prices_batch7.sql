-- =========================================================
-- Roofing sheet prices, batch 7: JP, SG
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
  and p.is_active and p.market in ('JP', 'SG')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('JP', 'JPY', 1439.77::numeric, 'Komeri',
   'https://www.komeri.com/shop/g/g359486/',
   'Galvalume corrugated sheet 0.27 mm x 6 shaku (1829 mm), JPY 1,580 incl. tax the sheet, about 600 mm working width (1.097 m2 cover) = JPY 1,439.77 per m2; sold in lots of 10. Captured 2026-12-30.', 'medium'),
  ('SG', 'SGD', 9.34::numeric, 'Bok Seng (Bshop)',
   'https://www.bshop.com.sg/Products/CONSTRUCTION-MATERIAL-n-PRODUCTS/INDUSTRIAL-CORRGUATED-ROOFING-PANEL-STEEL-ROOFING-HOARDING-SHEET-STEEL-ROOFING-SHEET',
   'Corrugated steel roofing sheet 1050 mm x 2 m, SGD 18.00 before GST, plus 9 pct GST = SGD 19.62 / 2.1 m2 of sheet = SGD 9.34 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'low')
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
  'Roofing sheet prices batch 7 (20261230024000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
