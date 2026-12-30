-- =========================================================
-- Roofing sheet prices, batch 5: IE, CH, AE, PH, TZ, TR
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
  and p.is_active and p.market in ('IE', 'CH', 'AE', 'PH', 'TZ', 'TR')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('IE', 'EUR', 18.98::numeric, 'Goodwins',
   'https://www.goodwins.ie/products/corrugated-iron-roofing-sheet-1-8-x-0-6-mtr-6ft-x-2ft.html',
   'Corrugated galvanised sheet 6 ft x 2 ft, EUR 20.50 incl. VAT each (1-11 sheets); 1.8 m x 600 mm cover (1.08 m2) = EUR 18.98 per m2 of cover. Captured 2026-12-30.', 'medium'),
  ('CH', 'CHF', 12.98::numeric, 'Hornbach',
   'https://www.hornbach.ch/de/p/precit-trapezblech-h12-anthrazitgrau-ral-7016-2500-x-910-x-0-4-mm/8846750/',
   'PRECIT Trapezblech H12 0.4 mm anthrazit, 2500 x 910 mm (847 mm cover), CHF 29.60 the sheet, CHF 12.98 per m2 as listed. Captured 2026-12-30.', 'medium'),
  ('AE', 'AED', 18.84::numeric, 'Fepy',
   'https://www.fepy.com/packaging/boxes-cartons/corrugated-sheet',
   'GI corrugated sheet 28 gauge (about 0.4 mm), 3 ft x 8 ft, AED 42.00 incl. VAT / 2.23 m2 of sheet = AED 18.84 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'low'),
  ('PH', 'PHP', 378.31::numeric, 'Wilcon Depot',
   'https://shop.wilcon.com.ph/rib-type-colored-roof-253400000239.html',
   'P.Tech rib type colored steel roof 0.4 x 1040 x 2440 mm, PHP 960.00 the piece / 2.54 m2 of sheet = PHP 378.31 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'medium'),
  ('TZ', 'TZS', 17340.0::numeric, 'ALAF (listed by Kitovu)',
   'https://kitovu.tz/roofing-sheets-price-tanzania',
   'ALAF Maxcover 28G box profile, TZS 17,600 per metre at 1015 mm cover = TZS 17,340 per m2 of cover; read from the ALAF online shop on 2026-11-12 as reported by Kitovu, so recheck. Captured 2026-12-30.', 'low'),
  ('TR', 'TRY', 284.4::numeric, 'DKP Sac',
   'https://dkpsac.com.tr/trapez-sac/',
   'Trapez sac 0.40 mm galvaniz, TRY 237.00 per m2 excl. KDV (December 2026 wholesale list), plus 20 pct KDV = TRY 284.40 per m2. Captured 2026-12-30.', 'low')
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
  'Roofing sheet prices batch 5 (20261230022000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
