-- =========================================================
-- Timber sections, batch 2: US, CA, FR, ZA
-- =========================================================
-- Continues 20261230011000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it, unsold sections left to the take-off's
-- cross-section fallback. Imperial lengths converted at 0.3048 m a foot.
-- Captured 2026-12-30, stored 'unverified'. Shelf prices, tax as shown.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('CA', 'FR', 'US', 'ZA')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('US', 'USD', 'timber-50x75-per-m', 1.37::numeric, 'Home Depot',
   'https://www.homedepot.com/b/Lumber-Composites-Dimensional-Lumber-Framing-Studs/Pick-Up-Today/N-5yc1vZc562Z1z175a5',
   '2 x 3 in x 8 ft dimensional lumber, USD 3.35 = USD 1.37 a metre. Store prices vary. Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 'timber-per-m', 2.68::numeric, 'Home Depot',
   'https://www.homedepot.com/b/Lumber-Composites-Dimensional-Lumber/Pick-Up-Today/N-5yc1vZc3tcZ1z175a5',
   '2 x 4 in x 10 ft premium SPF, USD 8.18 = USD 2.68 a metre. Store prices vary. Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 'timber-50x150-per-m', 4.3::numeric, 'Home Depot',
   'https://www.homedepot.com/p/2-in-x-6-in-x-12-ft-Premium-SPF-Dimensional-Lumber-6092/319595136',
   '2 x 6 in x 12 ft premium SPF, USD 15.73 = USD 4.30 a metre. Store prices vary. Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 'timber-50x200-per-m', 3.87::numeric, 'Home Depot',
   'https://www.homedepot.com/b/Lumber-Composites/2x8/N-5yc1vZbqpgZ1z0ywxx',
   '2 x 8 in x 12 ft premium southern yellow pine, USD 14.16 = USD 3.87 a metre. Store prices vary. Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 'timber-50x225-per-m', 5.23::numeric, 'Home Depot',
   'https://www.homedepot.com/b/Lumber-Composites/2x10/N-5yc1vZbqpgZ1z0ywxp',
   'Nearest section sold: 2 x 10 in x 12 ft premium southern yellow pine, USD 19.12 = USD 5.23 a metre (no 2 x 9 is sold). Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 'timber-per-m', 4.42::numeric, 'Home Depot Canada',
   'https://www.homedepot.ca/s/en/home/categories/building-materials/lumber-and-composites/dimensional-lumber-and-studs/spruce-dimensional-lumber',
   '2 x 4 in x 10 ft SPF premium, CAD 13.48 = CAD 4.42 a metre. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 'timber-50x150-per-m', 7.09::numeric, 'Home Depot Canada',
   'https://www.homedepot.ca/s/en/home/categories/building-materials/lumber-and-composites/dimensional-lumber-and-studs/spruce-dimensional-lumber',
   '2 x 6 in x 10 ft SPF premium, CAD 21.62 = CAD 7.09 a metre. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 'timber-50x200-per-m', 8.96::numeric, 'Home Depot Canada',
   'https://www.homedepot.ca/s/en/home/categories/building-materials/lumber-and-composites/2-in-x-8-in',
   '2 x 8 in x 8 ft SPF premium, CAD 21.84 = CAD 8.96 a metre. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 'timber-50x225-per-m', 11.03::numeric, 'Home Depot Canada',
   'https://www.homedepot.ca/s/en/home/categories/outdoors/sheds-and-outdoor-structures/gazebos-pergolas-and-solariums/12-ft-wood',
   'Nearest section sold: 2 x 10 in x 12 ft SPF premium, CAD 40.34 = CAD 11.03 a metre (no 2 x 9 is sold). Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-50x75-per-m', 5.02::numeric, 'Point P',
   'https://www.pointp.fr/p/bois-et-panneaux/chevron-sapin-epicea-traite-classe-2-l-4-80-m-63x75-mm-A1793541',
   'Nearest section sold: chevron sapin/epicea traite classe 2, 63 x 75 mm x 4.50 m, EUR 5.02 TTC a metre. Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-per-m', 4.97::numeric, 'Queguiner Materiaux',
   'https://www.queguiner.fr/bois-panneaux-mob-bardages/bois-de-charpente/planches-et-chevrons-traites/bois-de-charpente-50-x-5',
   'Bois de charpente 50 x 100 mm x 4.80 m traite, EUR 4.97 TTC a metre (EUR 4.14 HT). Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-50x150-per-m', 6.55::numeric, 'Queguiner Materiaux',
   'https://www.queguiner.fr/bois-panneaux-mob-bardages/bois-de-charpente/bois-de-charpente-traite',
   'Bois de charpente 50 x 150 mm traite (3.00-4.20 m), EUR 6.55 TTC a metre. Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-50x175-per-m', 10.46::numeric, 'Queguiner Materiaux',
   'https://www.queguiner.fr/bois-panneaux-mob-bardages/bois-de-charpente/bois-de-charpente-traite/bois-de-charpente-63-x-175-11',
   'Nearest section sold: bois de charpente 63 x 175 mm x 6.60 m traite, EUR 10.46 TTC a metre (EUR 8.72 HT). Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-75x200-per-m', 13.13::numeric, 'Queguiner Materiaux',
   'https://www.queguiner.fr/bois-panneaux-mob-bardages/bois-de-charpente/bois-de-charpente-traite',
   'Bois de charpente 75 x 200 mm traite (3.00-5.40 m), EUR 13.13 TTC a metre. Captured 2026-12-30.', 'medium'),
  ('FR', 'EUR', 'timber-75x225-per-m', 17.29::numeric, 'Queguiner Materiaux',
   'https://www.queguiner.fr/bois-panneaux-mob-bardages/bois-de-charpente/bois-de-charpente-traite/bois-de-charpente-75-x-225-11',
   'Bois de charpente 75 x 225 mm x 6.30 m traite, EUR 17.29 TTC a metre (EUR 14.41 HT). Captured 2026-12-30.', 'medium'),
  ('ZA', 'ZAR', 'timber-per-m', 41.37::numeric, 'BUCO',
   'https://www.buco.co.za/sa-pine-s5p-cca-38x114mm-6-6m-1172556',
   'SA pine S5P CCA 38 x 114 mm x 6.6 m, from R 273.04 = R 41.37 a metre. Store prices vary. Captured 2026-12-30.', 'medium'),
  ('ZA', 'ZAR', 'timber-50x150-per-m', 46.97::numeric, 'Brickline SA',
   'https://bricklinesa.co.za/product/sa-pine-rafter-plank-s5-38-x-152-x-6-6-m-timber/',
   'SA pine rafter plank S5 38 x 152 mm x 6.6 m (untreated), R 309.99 = R 46.97 a metre. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 2 (20261230012000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
