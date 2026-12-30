-- =========================================================
-- Roofing sheet prices, batch 1: US, GB, CA, AU, ZA, KE, DE
-- =========================================================
-- Every market except NG priced roofing sheets off an FX placeholder taken
-- from the live NG book. This replaces it with one real merchant page per
-- market. The calculator reads `roofing-sheet-per-piece` as a 1.5 m² panel
-- (ROOFING_SHEET_PRICE_REFERENCE_M2), so each capture is turned into a price
-- per m² of cover and multiplied by 1.5; the per-m² price is stored too, for
-- long-span roofs. FX placeholders are switched off, never deleted.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'roofing-sheet-per-piece' and p.price_type = 'material'
  and p.is_active and p.market in ('US', 'GB', 'CA', 'AU', 'ZA', 'KE', 'DE')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('US', 'USD', 22.19::numeric, 'The Home Depot',
   'https://www.homedepot.com/p/26-in-x-8-ft-Galvanized-Steel-5V-Crimp-Roof-Panel-4737001000/202081787',
   'Fabral 26 in x 8 ft galvanised 29-gauge 5V crimp panel, USD 32.98, covers 16 sq ft (1.486 m2) = USD 22.19 per m2 of cover. Captured 2026-12-30 (listed out of stock online).', 'medium'),
  ('GB', 'GBP', 7.87::numeric, 'Mighty Structural',
   'https://mightystructural.com/product/box-profile-roofing-sheets-plain-galvanised-0-5-mm/',
   'Box profile 0.5 mm plain galvanised, GBP 7.87 a metre inc VAT, 1 m cover = GBP 7.87 per m2 of cover. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 20.18::numeric, 'Patrick Morin',
   'https://patrickmorin.com/en/americana-steel-sheet-galvalume-29ga-36-in-x-8-ft-toam8',
   'IDEAL Americana Galvalume 29GA 36 in x 8 ft, CAD 44.99 / 2.23 m2 = CAD 20.18 per m2. Captured 2026-12-30.', 'medium'),
  ('AU', 'AUD', 25.83::numeric, 'Bunnings',
   'https://www.bunnings.com.au/s-rib-corrugated-steel-cladding-2400mm-0-42mm-bmt-colorbond-steel-classic-cream_p0910315',
   'Fielders S-Rib corrugated 0.42 mm BMT COLORBOND 2400 mm, AUD 47.25, 762 mm cover (1.829 m2) = AUD 25.83 per m2. Captured 2026-12-30.', 'medium'),
  ('ZA', 'ZAR', 138.44::numeric, 'Build it DTM',
   'https://builditdtm.co.za/product/ibr-0-47mm-x-3-0m',
   'IBR 0.47 mm x 3.0 m Z150, ZAR 284.90, 686 mm cover (2.058 m2) = ZAR 138.44 per m2. Captured 2026-12-30.', 'medium'),
  ('KE', 'KES', 785.71::numeric, 'Afrihome Mabati',
   'https://afrihomemabati.com/mabati-prices-in-kenya',
   'Box profile mabati gauge 28 glossy, KES 660 a running metre inc 16% VAT; 840 mm cover assumed (typical box profile) = KES 785.71 per m2. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 15.48::numeric, 'Dachheld24',
   'https://www.dachheld24.de/trapezblech-tp35-35-207-0-50-mm-25-m-polyester.html',
   'Trapezblech TP35 0.50 mm 25 um polyester, EUR 15.48 per m2 inc 19% VAT (1-54.99 m2). Captured 2026-12-30.', 'medium')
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
  'Roofing sheet prices batch 1 (20261230018000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
