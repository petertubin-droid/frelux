-- =========================================================
-- Roofing sheet prices, batch 2: FR, IN, BR, MX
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
  and p.is_active and p.market in ('FR', 'IN', 'BR', 'MX')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, per_m2, supplier, url, note, confidence) as (values
  ('FR', 'EUR', 9.9::numeric, 'Brico Depot',
   'https://www.bricodepot.fr/p/3662632004572/bac-acier-plaque-ardoise-50-100-polyester-900-x-2000-mm',
   'Bac acier 0.5 mm polyester 900 x 2000 mm, EUR 9.90 TTC le m2 (EUR 17.82 the sheet). Captured 2026-12-30.', 'medium'),
  ('IN', 'INR', 484.38::numeric, 'Pooja Roofing',
   'https://www.poojaroofing.com/colour-coated-roofing-sheet.html',
   'Colour coated corrugated 0.45 mm, INR 45 a sq ft (manufacturer list, 100 sq ft minimum) = INR 484.38 per m2; national guides give INR 48-88 a sq ft, so check locally. Captured 2026-12-30.', 'low'),
  ('BR', 'BRL', 41.81::numeric, 'Metalforte',
   'https://loja.metalforte.com.br/telha-trapezoidal-tr40-galvalume-0-43mm-x-3000mm-3-metros-00001957-01',
   'Telha trapezoidal TR40 galvalume 0.43 mm x 3 m, BRL 122.92; 980 mm useful width assumed (2.94 m2) = BRL 41.81 per m2. Captured 2026-12-30.', 'medium'),
  ('MX', 'MXN', 202.9::numeric, 'Tool Ferreterias',
   'https://www.toolferreterias.com/products/lamina-galvanizada-o-30-acanalada-c-26-de-3-66-mt-x-3',
   'Lamina galvanizada acanalada O-30 calibre 26, 3.66 m x 3 ft, MXN 679.10 / 3.347 m2 of sheet = MXN 202.90 per m2 (sheet area, not net cover). Captured 2026-12-30.', 'low')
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
  'Roofing sheet prices batch 2 (20261230019000).', 'unverified', r.confidence, now()
from rows r
join estimation_materials m on m.slug = r.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = r.market and p.is_active
);

commit;
