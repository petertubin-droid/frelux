-- =========================================================
-- Timber sections, batch 5: AT, FI
-- =========================================================
-- Continues 20261230012000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it (none of these three markets carries one today, so
-- the switch-off is a guard only), unsold sections left to the
-- take-off's cross-section fallback. Each section is priced as the
-- nearest size the yard sells: 60 mm thick in Austria
-- (KVH list), 48 mm in Finland. Per-length prices are divided by the length sold.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('AT', 'FI')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('AT', 'EUR', 'timber-50x75-per-m', 4.3::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 80 mm, EUR 4.30 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 'timber-per-m', 5.3::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 100 mm, EUR 5.30 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 'timber-50x150-per-m', 7.5::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 140 mm, EUR 7.50 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 'timber-50x175-per-m', 9.6::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 180 mm, EUR 9.60 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 'timber-50x200-per-m', 10.7::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 200 mm, EUR 10.70 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('AT', 'EUR', 'timber-50x225-per-m', 11.7::numeric, 'Zoechling Holz',
   'https://www.zoechling-holz.at/fileadmin/user_upload/Preislisten/Konstruktionsvollholz_Fichte_ab_16.9.2025.pdf',
   'Nearest section on the list: KVH Fichte C24 60 x 220 mm, EUR 11.70 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.', 'low'),
  ('FI', 'EUR', 'timber-per-m', 2.89::numeric, 'K-Rauta',
   'https://www.k-rauta.fi/kategoria/puutavara/lujuuslajitellut-puutavarat',
   'Nearest section sold: Runkopuu PROF C-24 48 x 98 mm, sold by the metre, EUR 2.89 a metre inc ALV. Captured 2026-12-30.', 'medium'),
  ('FI', 'EUR', 'timber-50x150-per-m', 4.35::numeric, 'K-Rauta',
   'https://www.k-rauta.fi/kategoria/puutavara/lujuuslajitellut-puutavarat',
   'Nearest section sold: Runkopuu PROF C-24 48 x 148 mm, sold by the metre, EUR 4.35 a metre inc ALV. Captured 2026-12-30.', 'medium'),
  ('FI', 'EUR', 'timber-50x200-per-m', 5.79::numeric, 'K-Rauta',
   'https://www.k-rauta.fi/tuote/runkopuu-prof-c-24-48x198/6438313558231',
   'Nearest section sold: Runkopuu PROF C-24 48 x 198 mm, sold by the metre, EUR 5.79 a metre inc ALV. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 5 (20261230015000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
