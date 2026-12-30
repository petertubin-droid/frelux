-- =========================================================
-- Timber sections, batch 3: IE, NZ, SE
-- =========================================================
-- Continues 20261230012000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it (none of these three markets carries one today, so
-- the switch-off is a guard only), unsold sections left to the
-- take-off's cross-section fallback. Each section is priced as the
-- nearest size the yard sells: 44 mm thick in Ireland, 45 mm in New
-- Zealand and Sweden. Per-length prices are divided by the length sold.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('IE', 'NZ', 'SE')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('IE', 'EUR', 'timber-50x75-per-m', 2.18::numeric, 'Irish Building Supply',
   'https://www.irishbuildingsupply.ie/white-deal-rough-treated-75mm-x-44mm-3-x-2-x-4-8m',
   'Nearest section sold: white deal rough treated 75 x 44 mm x 4.8 m, EUR 10.46 inc VAT = EUR 2.18 a metre. Captured 2026-12-30.', 'medium'),
  ('IE', 'EUR', 'timber-per-m', 2.9::numeric, 'Irish Building Supply',
   'https://www.irishbuildingsupply.ie/treated-white-deal-rough-100x44-4-8',
   'White deal rough treated 100 x 44 mm (4 x 2) x 4.8 m, EUR 13.94 inc VAT = EUR 2.90 a metre. Captured 2026-12-30.', 'medium'),
  ('IE', 'EUR', 'timber-50x150-per-m', 4.36::numeric, 'Irish Building Supply',
   'https://www.irishbuildingsupply.ie/white-deal-rough-treated-150mm-x-44mm-6-x-2-x-4-8m',
   'White deal rough treated 150 x 44 mm (6 x 2) x 4.8 m, EUR 20.91 inc VAT = EUR 4.36 a metre. Captured 2026-12-30.', 'medium'),
  ('IE', 'EUR', 'timber-50x175-per-m', 5.08::numeric, 'Irish Building Supply',
   'https://www.irishbuildingsupply.ie/white-deal-rough-treated-175mm-x-44mm-7-x-2-x-4-8m',
   'White deal rough treated 175 x 44 mm (7 x 2) x 4.8 m, EUR 24.40 inc VAT = EUR 5.08 a metre. Captured 2026-12-30.', 'medium'),
  ('IE', 'EUR', 'timber-50x225-per-m', 6.03::numeric, 'Irish Building Supply',
   'https://www.irishbuildingsupply.ie/white-deal-rough-treated-225mm-x-44mm-9-x-2-x-4-8m',
   'White deal rough treated 225 x 44 mm (9 x 2) x 4.8 m, EUR 28.93 inc VAT = EUR 6.03 a metre. Captured 2026-12-30.', 'medium'),
  ('NZ', 'NZD', 'timber-50x75-per-m', 3.88::numeric, 'Point Timber',
   'https://www.pointtimber.co.nz/100x50-h1-2-kd-mg-sg8/',
   '75 x 50 H1.2 KD MG SG8, NZD 3.37 a metre + GST = NZD 3.88 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.', 'medium'),
  ('NZ', 'NZD', 'timber-per-m', 4.95::numeric, 'Point Timber',
   'https://www.pointtimber.co.nz/100x50-h1-2-kd-mg-sg8/',
   '100 x 50 (90 x 45 finished) H1.2 KD MG SG8, NZD 4.30 a metre + GST = NZD 4.95 inc GST. Captured 2026-12-30.', 'medium'),
  ('NZ', 'NZD', 'timber-50x150-per-m', 8.2::numeric, 'Point Timber',
   'https://www.pointtimber.co.nz/100x50-h1-2-kd-mg-sg8/',
   '150 x 50 H1.2 KD MG SG8 6.0 m, NZD 7.13 a metre + GST = NZD 8.20 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.', 'medium'),
  ('NZ', 'NZD', 'timber-50x200-per-m', 11.03::numeric, 'Point Timber',
   'https://www.pointtimber.co.nz/100x50-h1-2-kd-mg-sg8/',
   '200 x 50 H1.2 KD MG SG8, NZD 9.59 a metre + GST = NZD 11.03 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 'timber-per-m', 29.05::numeric, 'Sunda Byggvaror',
   'https://sundabyggvaror.se/produkt/travaror/massiva-tragolv/bjalklag-undergolv/konstruktionsregel-c24/',
   'Nearest section sold: konstruktionsregel C24 45 x 95 mm x 4.8 m, SEK 139.45 = SEK 29.05 a metre. Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 'timber-50x150-per-m', 43.58::numeric, 'Sunda Byggvaror',
   'https://sundabyggvaror.se/produkt/travaror/massiva-tragolv/bjalklag-undergolv/konstruktionsregel-c24/',
   'Nearest section sold: konstruktionsregel C24 45 x 145 mm x 4.8 m, SEK 209.16 = SEK 43.58 a metre. Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 'timber-50x175-per-m', 50.83::numeric, 'Sunda Byggvaror',
   'https://sundabyggvaror.se/produkt/travaror/massiva-tragolv/bjalklag-undergolv/konstruktionsregel-c24/',
   'Nearest section sold: konstruktionsregel C24 45 x 170 mm x 4.8 m, SEK 243.96 = SEK 50.83 a metre. Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 'timber-50x200-per-m', 58.07::numeric, 'Sunda Byggvaror',
   'https://sundabyggvaror.se/produkt/travaror/massiva-tragolv/bjalklag-undergolv/konstruktionsregel-c24/',
   'Nearest section sold: konstruktionsregel C24 45 x 195 mm x 4.8 m, SEK 278.75 = SEK 58.07 a metre. Captured 2026-12-30.', 'medium'),
  ('SE', 'SEK', 'timber-50x225-per-m', 65.35::numeric, 'Sunda Byggvaror',
   'https://sundabyggvaror.se/produkt/travaror/massiva-tragolv/bjalklag-undergolv/konstruktionsregel-c24/',
   'Nearest section sold: konstruktionsregel C24 45 x 220 mm x 4.8 m, SEK 313.69 = SEK 65.35 a metre. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 3 (20261230013000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
