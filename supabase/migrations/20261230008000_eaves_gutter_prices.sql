-- =========================================================
-- Eaves gutter: sourced market prices
-- =========================================================
-- 'gutter-per-meter' is on every pitched roof in the Plan Studio
-- take-off and the Soffit & Gutter estimator, but only AU, FR, IN,
-- NG and ZA had a price, so in every other market the gutter line
-- was counted and never costed.
--
-- Same rules as the roof covering batches (20261230000000 on): one
-- retailer page per figure, captured 2026-12-30, stored 'unverified'
-- until a second supplier confirms it. The common shop gutter in each
-- market (PVC/vinyl; titanium zinc in Germany, galvanised steel in
-- Saudi Arabia, where those are the shelf product). A fixed length is
-- divided by its length. Shelf prices as the shop shows them (GB, NL,
-- IT, JP, KR, MX include VAT; US and CA before sales tax).
-- The UAE stays unpriced: no shop page stated both a price and a length.
-- =========================================================

begin;

with capture(market, currency, price, supplier, url, note, confidence) as (values
  ('GB', 'GBP', 2.63::numeric, 'Wickes',
   'https://www.wickes.co.uk/FloPlast-112mm-Black-Half-Round-Gutter---4m/p/431852',
   'FloPlast 112 mm half round PVC gutter, 4 m, GBP 10.50 (GBP 2.63 a metre). TWS Shop Freefoam 4 m GBP 7.50 ex VAT. Captured 2026-12-30.', 'medium'),
  ('US', 'USD', 3.44::numeric, 'Home Depot',
   'https://www.homedepot.com/p/Amerimax-Home-Products-5-in-x-10-ft-White-Vinyl-K-Style-Gutter-M0573/100079740',
   'Amerimax 5 in x 10 ft white vinyl K-style gutter, USD 10.48 before tax = USD 3.44 a metre. Spence Hardware lists the same gutter at USD 10.99. Captured 2026-12-30.', 'medium'),
  ('CA', 'CAD', 3.61::numeric, 'Seguin''s Hardware',
   'https://www.seguinshardware.ca/p/6a845295-23b0-4dab-b656-fecf16bd21fc/1789585',
   'Euramax M0573 vinyl gutter, 10 ft x 5 in, CAD 10.99 before tax = CAD 3.61 a metre. Captured 2026-12-30.', 'medium'),
  ('DE', 'EUR', 12.26::numeric, 'HBW Handel',
   'https://www.hbw-handel.de/dachrinne-halbrund-titanzink-groesse-und-laenge-auswaehlbar-333er-bzw-rg150-3m.html',
   'Titanzink Dachrinne halbrund 333 (RG 150), 3 m, EUR 36.79 inc VAT; shop base price EUR 12.26 a metre. Haus und Dach Zambelli 333 x 3 m EUR 49.49 (EUR 16.50/m). Captured 2026-12-30.', 'medium'),
  ('IT', 'EUR', 8.00::numeric, 'Edilizia Palermo',
   'https://edilizia.palermo.it/negozio/pozzetti_ispezione_e_griglie/grondaia/s702',
   'Grondaia (gronda 3 metri), EUR 24.00 inc IVA = EUR 8.00 a metre. Captured 2026-12-30.', 'low'),
  ('NL', 'EUR', 7.15::numeric, 'Onlineberegening.nl',
   'https://www.onlineberegening.nl/pvc/pvc-dakgoot/',
   'PVC goot 4 m 130 mm, EUR 28.59 inc BTW (EUR 23.63 ex) = EUR 7.15 a metre. Captured 2026-12-30.', 'medium'),
  ('KE', 'KES', 375::numeric, 'Winstar Hardware',
   'https://winstar.co.ke/shop/plumbing-pipes/gutter-pipes-fittings/ptg-gutter-4mtrs/',
   'PTG PVC gutter, 4 m, KSh 1,500 = KSh 375 a metre. A&D Store KSh 1,222; eBuild box profile 4 m KSh 1,400. Captured 2026-12-30.', 'medium'),
  ('GH', 'GHS', 45.45::numeric, 'Warehouse Ghana',
   'https://www.warehouseghana.com/product/durable-pvc-rain-gutter-for-all-weather',
   'PVC rain gutter, 13 ft (3.96 m), GHS 180-195; GHS 180 = GHS 45.45 a metre. Jiji Ghana listings GHS 110-150 a length, negotiable. Captured 2026-12-30.', 'low'),
  ('SA', 'SAR', 12.08::numeric, 'Madar',
   'https://www.madar.com/en_SA/zinc-rain-gutter-mazrab-10-cm-x-0-50-mm-x-3-m.html',
   'Galvanised rain gutter (mazrab) 10 cm x 0.50 mm x 3 m, SAR 36.23 = SAR 12.08 a metre. Captured 2026-12-30.', 'medium'),
  ('BR', 'BRL', 31.23::numeric, 'Obra Certa Atacado',
   'https://obracertaatacado.com/produto/calha-pvc-classic-branco-12cm-3m-odem/',
   'Calha PVC Classic branca 12 cm x 3 m (Odem), BRL 93.70 = BRL 31.23 a metre. Tigre Aquapluv beiral 3 m BRL 149.90 at A Potiguar (on sale). Captured 2026-12-30.', 'medium'),
  ('MX', 'MXN', 87.62::numeric, 'Home Depot Mexico',
   'https://www.homedepot.com.mx/p/canalon-tradicional-blanco-307-cm-m0573-136213',
   'Canalon tradicional blanco 307 cm (Amerimax M0573), MXN 269.00 = MXN 87.62 a metre. Captured 2026-12-30.', 'medium'),
  ('JP', 'JPY', 689::numeric, 'Komeri',
   'https://www.komeri.com/shop/c/c23080102/?style=D',
   'Sekisui / Panasonic half round eaves gutter 105 x 3600 mm, JPY 2,480 inc tax = JPY 689 a metre. Captured 2026-12-30.', 'medium'),
  ('KR', 'KRW', 6733::numeric, 'Samik Store',
   'https://samikstore.com/shop_view/875',
   'S-lon gutter DA35, 3 m, KRW 20,200 = KRW 6,733 a metre. Captured 2026-12-30.', 'medium'),
  ('CN', 'CNY', 10.80::numeric, 'Hangzhou Yuepeng Building Materials (jc001.cn)',
   'https://goods.jc001.cn/detail/2581718.html',
   'PVC eaves gutter, reference price CNY 10.80 a metre. Other jc001.cn suppliers CNY 11.00-13.00 a metre. Supplier reference price, not a shelf price. Captured 2026-12-30.', 'low'),
  ('ID', 'IDR', 22750::numeric, 'Cahaya Baru Group (Tokopedia)',
   'https://www.tokopedia.com/cahayabarugroup/talang-air-power-tebal-4-m',
   'Talang air Power tebal G-140, PVC, 4 m x 14 cm, IDR 91,000 = IDR 22,750 a metre, delivery extra. Captured 2026-12-30.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-30', true,
  'manual', 'retail', 'metre', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Eaves gutter prices (20261230008000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = 'gutter-per-meter'
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
