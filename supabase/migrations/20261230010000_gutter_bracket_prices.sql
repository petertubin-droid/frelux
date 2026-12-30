-- =========================================================
-- Gutter brackets: sourced market prices
-- =========================================================
-- 'gutter-bracket-per-piece' is one fascia bracket or hanger. Ten
-- markets had a price. IT, NL and MX stay unpriced: no page stated a
-- single-bracket price.
--
-- Same rules as the roof covering batches (20261230000000 on): one
-- retailer page per figure, captured 2026-12-30, stored 'unverified'
-- until a second supplier confirms it. Shelf prices as the shop shows
-- them; US and CA before sales tax.
-- =========================================================

begin;

with capture(market, currency, price, supplier, url, note, confidence) as (values
  ('CA', 'CAD', 4.99::numeric, 'Weeks Home Hardware',
   'https://weekshomehardware.ca/p/euramax-canada-contemporary-white-hidden-vinyl-gutter-hook-2636384',
   'Euramax contemporary white hidden vinyl gutter hook, CAD 4.99 each. Instacart (Home Depot) Amerimax hidden hook CAD 4.98. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 1.0::numeric, 'Wickes',
   'https://www.wickes.co.uk/FloPlast-112mm-White-Half-Round-Gutter-Fascia-Bracket/p/114618',
   'FloPlast 112 mm white half round gutter fascia bracket, GBP 1.00 each. Pack of 10 GBP 9.00. Captured 2026-12-30.', 'medium'),
  ('KE', 'KES', 120::numeric, 'Alcove Interiors',
   'https://alcoveinteriors.co.ke/product/gutter-bracket-holder-140mm-white',
   'Gutter bracket holder 140 mm, white PVC, KES 120. Ali Glaziers KES 108; Vanjan Mabati KES 120. Captured 2026-12-30.', 'medium'),
  ('GH', 'GHS', 10::numeric, 'A & T Roofing (Jiji Ghana)',
   'https://jiji.com.gh/tema-metropolitan/building-materials/ghc10-for-gutter-hangers-qiwemnveFgfQy6c82n',
   'PVC gutter hanger, GHS 10 each (listing). Another Jiji dealer GHS 20. Captured 2026-12-30.', 'low'),
  ('JP', 'JPY', 178::numeric, 'Komeri',
   'https://www.komeri.com/shop/c/c23080708/?maker=4920501&style=D',
   'Eaves gutter bracket, 3 x 13 front fix with hook, for 105 mm gutter, JPY 178 inc tax. Captured 2026-12-30.', 'medium'),
  ('KR', 'KRW', 1000::numeric, 'Adpannel',
   'https://adpannel.com/shop/item.php?it_id=1763700059',
   'Gutter hanger (mulbadi geori-soe), KRW 1,000. Daejin Building Materials (djbm.co.kr) KRW 1,600 inc VAT. Captured 2026-12-30.', 'medium'),
  ('CN', 'CNY', 7.2::numeric, 'Taobao',
   'https://pcdetail.taobao.com/NkYyQUJJa3NqMjNuMXFsOThnZk4rdz09.html',
   'Eaves gutter bracket (tiangou tuojia), CNY 7.20. Galvanised hook on another Taobao listing CNY 5.99. Captured 2026-12-30.', 'low'),
  ('ID', 'IDR', 11489::numeric, 'SIPLah Toko Ladang',
   'https://siplah.tokoladang.co.id/p/gantungan-talang-air.696989',
   'Gantungan talang air (gutter hanger), IDR 11,489 inc PPN. Monotaro Asvira PVC hanger IDR 2,900-4,900 before PPN. Captured 2026-12-30.', 'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'piece', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Gutter bracket prices (20261230010000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = 'gutter-bracket-per-piece'
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
