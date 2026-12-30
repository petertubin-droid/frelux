-- =========================================================
-- Downpipes: sourced market prices
-- =========================================================
-- 'downpipe-per-piece' is one downpipe length as the shop sells it
-- (2.7 to 4 m). Only AU, DE, FR, GB, IT and NG had a price. Markets
-- where only plain drain pipe could be found (IN, AE, SA) are low
-- confidence; NL, GH, CN, MX and ID stay unpriced: no page stated a
-- clear downpipe price.
--
-- Same rules as the roof covering batches (20261230000000 on): one
-- retailer page per figure, captured 2026-12-30, stored 'unverified'
-- until a second supplier confirms it. Shelf prices as the shop shows
-- them; US and CA before sales tax.
-- =========================================================

begin;

with capture(market, currency, price, supplier, url, note, confidence) as (values
  ('US', 'USD', 15.48::numeric, 'Home Depot',
   'https://www.homedepot.com/p/Amerimax-Home-Products-2-in-x-3-in-x-10-ft-White-Vinyl-Downspout-M0593/100066339',
   'Amerimax 2 x 3 in x 10 ft white vinyl downspout, USD 15.48 before tax. Ace Hardware USD 16.99. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 15.99::numeric, 'Chamberlain Timber Mart',
   'https://www.chamberlaintimbermart.ca/pd/m0593-white-vinyl-downspout-3x2-10/5401',
   'M0593 white vinyl downspout 3 x 2 in x 10 ft, CAD 15.99 each. BMR Euramax square 10 ft CAD 18.78. Captured 2026-12-30.', 'medium'),
  ('BR', 'BRL', 149.9::numeric, 'Telhanorte',
   'https://www.telhanorte.com.br/condutor-circular-aquapluv-style-branco-tigre-506419/p',
   'Condutor circular Aquapluv Style Tigre, 3 m, branco, BRL 149.90. Loja Solar 88 mm x 3 m BRL 152.80. Captured 2026-12-30.', 'medium'),
  ('KE', 'KES', 1520::numeric, 'Screwfix Hardware (Nairobi)',
   'https://screwfixhardware.com/product/pvc-downpipes/',
   'PVC downpipe 4 m x 3 in, white, KSh 1,520. Modern Mabati KSh 1,500; Roofmasters KSh 1,050. Captured 2026-12-30.', 'medium'),
  ('ZA', 'ZAR', 179.0::numeric, 'Chamberlains',
   'https://www.chamberlains.co.za/marley-vynadeep-pvc-round-socketed-downpipe-3m-dph310-1020002',
   'Marley Vynadeep PVC round socketed downpipe, 3 m (DPH310), ZAR 179.00. Leroy Merlin Vynadeep socketed 3 m ZAR 175.00. Captured 2026-12-30.', 'medium'),
  ('JP', 'JPY', 2280::numeric, 'Komeri',
   'https://www.komeri.com/shop/c/c23080202_dD_spr/',
   'Panasonic round downpipe (tatedoi) 60 x 2700 mm, JPY 2,280 inc tax. Captured 2026-12-30.', 'medium'),
  ('KR', 'KRW', 9000::numeric, 'Baro09',
   'https://www.baro09.com/product/detail.html?cate_no=768&display_group=1&product_no=17884',
   'Downpipe (seonhomtong) zinc black, 3000 mm, KRW 9,000, delivery extra. Captured 2026-12-30.', 'medium'),
  ('IN', 'INR', 390::numeric, 'NirmaanKart',
   'https://nirmaankart.com/finolex-75mm-3inch-3meter-type-a-swr-pipe/',
   'Finolex 75 mm (3 in) x 3 m Type A SWR pipe, INR 390 (MRP INR 658), the pipe Indian builders run as a rainwater downpipe. Jaytra Prince 3 m INR 338. Captured 2026-12-30.', 'low'),
  ('AE', 'AED', 16.38::numeric, 'Gooxoom',
   'https://gooxoom.com/product/pvc-pipe-75-mm-3-meter',
   'PVC pipe 75 mm x 3 m, AED 16.38 a piece; plain pipe used as a downpipe. Captured 2026-12-30.', 'low'),
  ('SA', 'SAR', 32::numeric, 'Muwerid',
   'https://muwerid.com/product/pvc-drainage-pipe-110mm-x-3m',
   'PVC drainage pipe 110 mm x 3 m, SAR 32; plain drain pipe used as a downpipe. Captured 2026-12-30.', 'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'piece', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Downpipe prices (20261230009000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = 'downpipe-per-piece'
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
