-- =========================================================
-- Timber sections, batch 1: GB, DE, NL, KE, AU
-- =========================================================
-- The roof take-off prices each framing member in its own section
-- (20261230007000). Outside Nigeria the 50 x 100 mm 'timber-per-m'
-- price was not a local price: it was the Nigerian price converted at
-- the exchange rate ('FX reference from the live NG book'), which put
-- UK timber at GBP 0.74 a metre. Every section scaled from it was
-- wrong by the same factor.
--
-- This batch prices the sections each market's timber yard sells, from
-- one yard page per market, and switches off (never deletes) the FX
-- placeholder for 50 x 100 mm where a real price replaces it. A
-- section a market does not sell stays unpriced and keeps being priced
-- from 50 x 100 mm by cross-section, as the take-off says on the line.
-- Where a market sells a slightly different section (60 mm KVH in
-- Germany, 45 mm MGP10 in Australia) the note names it.
--
-- Captured 2026-12-30, stored 'unverified' until a second supplier
-- confirms it. Shelf prices as the yard shows them, VAT included.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('AU', 'DE', 'GB', 'KE', 'NL')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('GB', 'GBP', 'timber-50x75-per-m', 3.73::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 75 mm x 3.6 m regularised treated sawn C16, GBP 13.42 inc VAT = GBP 3.73 a metre. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 'timber-per-m', 4.68::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 100 mm x 4.8 m regularised treated sawn C24, GBP 22.48 inc VAT = GBP 4.68 a metre. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 'timber-50x150-per-m', 7.39::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 150 mm x 4.8 m regularised treated sawn C24, GBP 35.46 inc VAT = GBP 7.39 a metre. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 'timber-50x175-per-m', 8.16::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 175 mm x 4.8 m regularised treated sawn C24, GBP 39.19 inc VAT = GBP 8.16 a metre. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 'timber-50x200-per-m', 9.85::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 200 mm x 4.8 m regularised treated sawn C24, GBP 47.30 inc VAT = GBP 9.85 a metre. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 'timber-50x225-per-m', 9.71::numeric, 'Travis Perkins',
   'https://www.travisperkins.co.uk/shop/regularised-treated-timber',
   '47 x 225 mm x 4.8 m regularised treated sawn C24, GBP 46.62 inc VAT = GBP 9.71 a metre (on the day it was below the 47 x 200 price). Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-50x75-per-m', 3.4::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 80 mm, from EUR 3.40 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-per-m', 4.25::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 100 mm, from EUR 4.25 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-50x150-per-m', 6.8::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 160 mm, from EUR 6.80 a metre inc VAT (60 x 140 EUR 5.95). Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-50x175-per-m', 7.65::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 180 mm, from EUR 7.65 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-50x200-per-m', 8.5::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 200 mm, from EUR 8.50 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 'timber-50x225-per-m', 9.35::numeric, 'Holzwerk Wernshausen',
   'https://holzwerk-wernshausen.de/index.php?cPath=70_71_74',
   'Nearest section sold: KVH spruce NSi 60 x 220 mm, from EUR 9.35 a metre inc VAT. Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-50x75-per-m', 1.87::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-50x75',
   'Vuren geschaafd 50 x 75 mm, from EUR 1.87 a metre inc BTW (EUR 1.55 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-per-m', 2.75::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-50x100',
   'Vuren geschaafd 50 x 100 mm, from EUR 2.75 a metre inc BTW (EUR 2.27 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-50x150-per-m', 4.71::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-50x150',
   'Vuren geschaafd 50 x 150 mm, EUR 4.71 a metre inc BTW (EUR 3.89 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-50x175-per-m', 7.79::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-50x175',
   'Vuren geschaafd 50 x 175 mm (44 x 170), from EUR 7.79 a metre inc BTW (EUR 6.44 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-50x200-per-m', 9.46::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-50x200',
   'Vuren geschaafd 50 x 200 mm (44 x 195), EUR 9.46 a metre inc BTW (EUR 7.82 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-75x200-per-m', 9.44::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-75x200',
   'Vuren geschaafd 75 x 200 mm (70 x 195), from EUR 9.44 a metre inc BTW (EUR 7.80 ex). Captured 2026-12-30.', 'medium'),
  ('NL', 'EUR', 'timber-75x225-per-m', 10.64::numeric, 'Sleiderink',
   'https://www.sleiderink.nl/vuren-geschaafd-75x225',
   'Vuren geschaafd 75 x 225 mm (70 x 220), from EUR 10.64 a metre inc BTW (EUR 8.79 ex). Captured 2026-12-30.', 'medium'),
  ('KE', 'KES', 'timber-per-m', 160.76::numeric, 'Gikomba timber dealer (PigiaMe)',
   'https://www.pigiame.co.ke/listings/roofing-timber-cypress-bluegum-pine-6860313',
   'Cypress 4 x 2 in, KSh 49 a foot = KSh 160.76 a metre. Propify lists cypress 2 x 4 at KSh 120 a metre. Captured 2026-12-30.', 'low'),
  ('KE', 'KES', 'timber-50x150-per-m', 259.19::numeric, 'Gikomba timber dealer (PigiaMe)',
   'https://www.pigiame.co.ke/listings/roofing-timber-cypress-bluegum-pine-6860313',
   'Cypress 6 x 2 in, KSh 79 a foot = KSh 259.19 a metre. Propify lists cypress 2 x 6 at KSh 200 a metre. Captured 2026-12-30.', 'low'),
  ('KE', 'KES', 'timber-50x200-per-m', 410.1::numeric, 'Gikomba timber dealer (PigiaMe)',
   'https://www.pigiame.co.ke/listings/roofing-timber-cypress-bluegum-pine-6860313',
   'Cypress 8 x 2 in, KSh 125 a foot = KSh 410.10 a metre. Captured 2026-12-30.', 'low'),
  ('AU', 'AUD', 'timber-50x75-per-m', 5.12::numeric, 'Bunnings',
   'https://www.bunnings.com.au/products/building-hardware/timber/framing-timber/structural-pine/untreated-structural-pine',
   'Nearest section sold: 70 x 45 mm MGP10 untreated pine 2.4 m, AUD 12.29 = AUD 5.12 a metre. Captured 2026-12-30.', 'medium'),
  ('AU', 'AUD', 'timber-per-m', 5.12::numeric, 'Bunnings',
   'https://www.bunnings.com.au/products/building-hardware/timber/framing-timber/structural-pine/untreated-structural-pine',
   '90 x 45 mm MGP10 untreated pine 2.4 m, AUD 12.29 = AUD 5.12 a metre. Captured 2026-12-30.', 'medium'),
  ('AU', 'AUD', 'timber-50x150-per-m', 11.28::numeric, 'Bunnings',
   'https://www.bunnings.com.au/products/building-hardware/timber/framing-timber/structural-pine/untreated-structural-pine',
   '140 x 45 mm MGP10 untreated pine 3.6 m, AUD 40.61 = AUD 11.28 a metre. Captured 2026-12-30.', 'medium'),
  ('AU', 'AUD', 'timber-50x200-per-m', 14.43::numeric, 'Bunnings',
   'https://www.bunnings.com.au/products/building-hardware/timber/framing-timber/structural-pine/untreated-structural-pine',
   '190 x 45 mm MGP10 untreated pine 2.4 m, AUD 34.63 = AUD 14.43 a metre. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 1 (20261230011000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
