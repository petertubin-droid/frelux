-- =========================================================
-- Valley gutter: first sourced market prices
-- =========================================================
-- Same rules as the roof covering batches (20261230000000 on): one
-- retailer page per figure, captured 2026-12-30, stored 'unverified'
-- until a second supplier confirms it. A market with no shop page
-- stating a valley price (Ghana, Canada at the 600 mm width an open
-- valley needs, and the rest) stays unpriced: counted, not costed.
--
-- Unit: one metre of valley, the take-off's unit. A fixed length is
-- divided by its length. UK and AU figures include VAT/GST, like
-- those books' other shelf prices; US figures are before sales tax.
-- =========================================================

begin;

with capture(market, currency, price, supplier, url, note, confidence) as (values
  ('NG', 'NGN', 5000::numeric, 'Buildocrat (Lagos price)',
   'https://buildocrat.store/materials/roofing/m-rf-06-aluminium-ridge-cap-flashing-per-m/',
   'Aluminium ridge cap / flashing, per metre: NGN 5,000 in Lagos (NGN 4,700 Abuja; market range NGN 3,800-5,650), checked 29 Sep 2026. Nigerian roofers bend valleys from this flashing; no separate valley item was found. Captured 2026-12-30.', 'low'),
  ('KE', 'KES', 610::numeric, 'Tujenge Mabati (Syokimau)',
   'https://tujengemabati.co.ke/tujenge-valleys',
   'Tujenge Mabati valley, gauge 28 steel, 2 m x 345 mm, KES 610 per metre. Others: Maisha Mabati KES 350/m, Capital Mabati KES 600-700/m, AlphaMabati KES 480-750/m. Captured 2026-12-30.', 'medium'),
  ('GB', 'GBP', 13.27::numeric, 'Roofing Superstore',
   'https://www.roofingsuperstore.co.uk/browse/pitched-roofing/grp-valley-troughs/valleys-1/tile-valleys.html',
   'Harcon Corodrain DX30 heavy duty D-type universal GRP valley trough, 3 m, GBP 39.82 inc VAT = GBP 13.27 a metre. Lighter B-type for slate/plain tiles GBP 22.96 (GBP 7.65/m). Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 10.82::numeric, 'Home Depot',
   'https://www.homedepot.com/b/Building-Materials-Roofing-Roof-Flashing-Roll-Flashing/Aluminum/N-5yc1vZas6dZ1z0usgq',
   'Gibraltar Building Products 24 in x 10 ft aluminium roll valley flashing, USD 32.99 before tax = USD 10.82 a metre (24 in is the width an open valley under shingles is lined with). Captured 2026-12-30.', 'medium'),
  ('ZA', 'ZAR', 69.97::numeric, 'Build it (DTM, Benoni)',
   'https://builditdtm.co.za/product/flashing-valley-400-x-3-0m',
   'Valley flashing 400 mm x 3.0 m, ZAR 209.90 = ZAR 69.97 a metre. Chamberlain galvanised 400 x 0.4 mm x 1.8 m ZAR 139.00 (ZAR 77.22/m). Captured 2026-12-30.', 'medium'),
  ('AU', 'AUD', 14.00::numeric, 'Metal Roofing Online',
   'https://www.metalroofingonline.com.au/products/flashings/',
   'COLORBOND valley gutter flashing, AUD 14.00 per lineal metre inc GST, cut to length. GK Roofing (Melbourne) lists AUD 11.94/m. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Valley gutter prices (20261230006000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = 'valley-gutter-per-meter'
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
