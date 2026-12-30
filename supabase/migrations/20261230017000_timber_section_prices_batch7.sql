-- =========================================================
-- Timber sections, batch 7: AE, BR, GH, JP
-- =========================================================
-- Continues 20261230012000: one timber-yard page per market, the FX
-- placeholder for 50 x 100 mm switched off (never deleted) where a real
-- price replaces it (all four carry one today), unsold sections left to the
-- take-off's cross-section fallback. Each section is priced as the
-- nearest size the yard sells: 38-63 mm thick in Belgium,
-- nominal 2 in elsewhere. Per-length prices are divided by the length sold.
-- Captured 2026-12-30, stored 'unverified'.
-- =========================================================

begin;

update estimation_prices p set is_active = false
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and p.is_active and p.market in ('AE', 'BR', 'GH', 'JP')
  and p.price_source like 'FX reference from the live NG book%';

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('AE', 'AED', 'timber-per-m', 10.1::numeric, 'Fepy',
   'https://www.fepy.com/romanian-whitewood-2-x-4-x-4m-38mm-x-78mm-for-construction-use-per-pcs',
   'Nearest section sold: Romanian whitewood 2 x 4 (38 x 78 mm) x 4 m, AED 40.41 a piece inc 5% VAT / 4 m = AED 10.10 a metre. Captured 2026-12-30.', 'medium'),
  ('BR', 'BRL', 'timber-50x75-per-m', 6.3::numeric, 'Balaroti',
   'https://www.balaroti.com.br/fabricante/bonfim',
   'Viga de pinus bruta Bonfim 5 x 7.5 cm (2 x 3) x 3 m, BRL 18.90 / 3 m = BRL 6.30 a metre. Captured 2026-12-30.', 'medium'),
  ('BR', 'BRL', 'timber-per-m', 8.3::numeric, 'Balaroti',
   'https://www.balaroti.com.br/fabricante/bonfim',
   'Viga de pinus bruta Bonfim 5 x 10 cm (2 x 4) x 3 m, BRL 24.90 / 3 m = BRL 8.30 a metre. Captured 2026-12-30.', 'medium'),
  ('GH', 'GHS', 'timber-per-m', 15.38::numeric, 'FINDR Shop',
   'https://findrshop.com/item/wawa-timber-2x4-b435230489b54064a0714b0f1adb51bd',
   'Wawa timber 2 x 4 x 16 ft, GHS 75 a piece / 4.877 m = GHS 15.38 a metre (bought-and-delivered price; Accra yards list GHS 32-45 a piece), so check locally. Captured 2026-12-30.', 'low'),
  ('JP', 'JPY', 'timber-per-m', 350.68::numeric, 'Cainz',
   'https://www.cainz.com/search/?category=601623',
   'Nearest section sold: SPF 2 x 4 12 ft (38 x 89 x 3650 mm), JPY 1,280 inc tax / 3.65 m = JPY 350.68 a metre. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Timber section prices batch 7 (20261230017000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
