-- =========================================================
-- Timber sections, batch 4: DK, NO, PL
-- =========================================================
-- Continues 20261230012000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it (none of these three markets carries one today, so
-- the switch-off is a guard only), unsold sections left to the
-- take-off's cross-section fallback. Each section is priced as the
-- nearest size the yard sells: 45 mm thick in Denmark
-- and Poland, 48 mm in Norway. Per-length prices are divided by the length sold.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('DK', 'NO', 'PL')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('DK', 'DKK', 'timber-50x75-per-m', 16.5::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae',
   'Nearest section sold: hovlet spaertrae C24 45 x 70 mm, from DKK 16.50 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 'timber-per-m', 21.5::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae/45x95mm-hovlet-spaertrae?child_product_id=339464',
   'Nearest section sold: hovlet spaertrae C24 45 x 95 mm (max 5.4 m), DKK 21.50 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 'timber-50x150-per-m', 31.5::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae',
   'Nearest section sold: hovlet spaertrae C24 45 x 145 mm (max 5.4 m), from DKK 31.50 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 'timber-50x175-per-m', 43.0::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae',
   'Nearest section sold: hovlet spaertrae C24 45 x 170 mm (max 5.4 m), from DKK 43.00 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 'timber-50x200-per-m', 45.0::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae',
   'Nearest section sold: hovlet spaertrae C24 45 x 195 mm (max 5.4 m), from DKK 45.00 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('DK', 'DKK', 'timber-50x225-per-m', 56.0::numeric, '10-4.dk',
   'https://www.10-4.dk/varer/byggematerialer/trae/spaertrae',
   'Nearest section sold: hovlet spaertrae C24 45 x 220 mm (max 5.4 m), from DKK 56.00 a metre inc moms. Captured 2026-12-30.', 'medium'),
  ('NO', 'NOK', 'timber-per-m', 37.85::numeric, 'Byggmax (via Plankeborsen)',
   'https://xn--plankebrsen-mgb.no/produkt/konstruksjonsvirke-48x98-p01',
   'Konstruksjonsvirke C24 48 x 98 mm, NOK 37.85 a running metre at Byggmax, lowest of 9 chains compared (price checked 2026-12-28). Captured 2026-12-30.', 'medium'),
  ('NO', 'NOK', 'timber-50x150-per-m', 44.55::numeric, 'Plankeborsen (lowest of 9 chains)',
   'https://xn--plankebrsen-mgb.no/produkt/konstruksjonsvirke-48x98-p01',
   'Konstruksjonsvirke 48 x 148 mm, from NOK 44.55 a running metre across 9 chains (listed as a neighbouring size on the 48 x 98 page). Lowest-price figure, so check locally. Captured 2026-12-30.', 'low'),
  ('PL', 'PLN', 'timber-50x75-per-m', 9.0::numeric, 'Tartak Drwal',
   'https://www.tartakdrwal.pl/c24-suche-strugane',
   'Nearest section sold: kantowka C24 struga 45 x 70 mm, PLN 9.00 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('PL', 'PLN', 'timber-per-m', 12.0::numeric, 'Tartak Drwal',
   'https://www.tartakdrwal.pl/c24-suche-strugane',
   'Nearest section sold: kantowka C24 struga 45 x 95 mm, PLN 12.00 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('PL', 'PLN', 'timber-50x150-per-m', 18.5::numeric, 'Tartak Drwal',
   'https://www.tartakdrwal.pl/c24-suche-strugane',
   'Nearest section sold: kantowka C24 struga 45 x 145 mm, PLN 18.50 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('PL', 'PLN', 'timber-50x175-per-m', 21.0::numeric, 'Tartak Drwal',
   'https://www.tartakdrwal.pl/c24-suche-strugane',
   'Nearest section sold: kantowka C24 struga 45 x 170 mm, PLN 21.00 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('PL', 'PLN', 'timber-50x200-per-m', 25.0::numeric, 'Tartak Drwal',
   'https://www.tartakdrwal.pl/c24-suche-strugane',
   'Nearest section sold: kantowka C24 struga 45 x 195 mm, PLN 25.00 a metre inc VAT. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 4 (20261230014000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
