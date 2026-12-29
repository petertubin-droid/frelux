-- =========================================================
-- Roof coverings, batch 1: first sourced market prices
-- =========================================================
-- Prices for the four roof-covering materials added in
-- 20261229230000, only in markets where the covering is a normal
-- product and a retailer page states a unit price. A market that
-- does not sell a covering keeps it unpriced (counted, not costed)
-- rather than borrowing another market's figure.
--
-- Units match the Plan Studio take-off (roof-parametric.ts):
--   stone-coated tile 0.44 m2 a piece, shingle bundle 3.1 m2,
--   concrete tile 0.099 m2 (about 10 a m2), slate 0.05 m2 (20 a m2).
-- Each figure is one retailer web page captured 2026-12-29, so it is
-- stored 'unverified' until a second supplier confirms it.
-- UK figures are ex VAT, matching how merchants quote trade prices.
-- =========================================================

begin;

with capture(market, currency, slug, price, sale_unit, supplier, url, note) as (values
  ('NG', 'NGN', 'stone-coated-tile-per-piece', 4600::numeric, 'piece',
   'Eze Done Aluminium (Gerard dealer, Lagos)',
   'https://www.ezedonealuminium.com/products/stone-coated-roman-tile',
   'Gerard Roman stone-coated tile, NGN 4,600 per sheet, Nov 2026, delivery extra. Other Lagos dealers: NGN 4,400 (0.50 mm) to NGN 6,250 (Buildocrat Lagos). Captured 2026-12-29.'),
  ('KE', 'KES', 'stone-coated-tile-per-piece', 600::numeric, 'piece',
   'Maisha Mabati (Ruiru, Nairobi)',
   'https://www.maishamabati.co.ke/products/stone-coated',
   'Stone coated roofing tile, KSh 600 per piece (factory price). NRI Steel quotes KSh 700-850 a piece. Captured 2026-12-29.'),
  ('US', 'USD', 'asphalt-shingle-per-bundle', 46.97::numeric, 'bundle',
   'Home Depot',
   'https://www.homedepot.com/p/Owens-Corning-TruDefinition-Duration-Onyx-Black-Algae-Resistant-Architectural-Roof-Shingles-32-8-sq-ft-per-Bundle-TD01/205655965',
   'Owens Corning TruDefinition Duration architectural shingles, 32.8 sq ft (3.05 m2) a bundle, USD 46.97 before tax. Captured 2026-12-29.'),
  ('CA', 'CAD', 'asphalt-shingle-per-bundle', 44.97::numeric, 'bundle',
   'Kent Building Supplies',
   'https://kent.ca/en/cambridge-charcoal-grey-architectural-shingle-33-3-sqf-1010785-chg',
   'IKO Cambridge architectural shingle, 33.3 sq ft (3.09 m2) a bundle, CAD 44.97 before tax. BMR lists the same at CAD 44.98. Captured 2026-12-29.'),
  ('GB', 'GBP', 'concrete-roof-tile-per-piece', 1.47::numeric, 'each',
   'Sydenhams',
   'https://www.sydenhams.co.uk/marley-modern-roof-tile-smooth-grey-each',
   'Marley Modern interlocking concrete tile 420 x 330 mm, 9.9-10.7 a m2, GBP 1.47 ex VAT each. W Madden lists GBP 1.35 ex VAT. Captured 2026-12-29.'),
  ('GB', 'GBP', 'natural-slate-per-piece', 2.25::numeric, 'each',
   'Roofing Superstore',
   'https://www.roofingsuperstore.co.uk/product/kennack-pre-holed-standard-spanish-natural-slate-500mm-x-250mm.html',
   'Kennack pre-holed standard Spanish natural slate 500 x 250 mm, GBP 2.70 inc VAT (GBP 2.25 ex VAT) each. Range GBP 2.20-2.80 inc VAT across grades. Captured 2026-12-29.'),
  ('ZA', 'ZAR', 'concrete-roof-tile-per-piece', 11.99::numeric, 'each',
   'Build it (Kowie)',
   'https://buildit.co.za/store/95/product/4077476',
   'Coverland Double Roman concrete tile 420 x 332 mm, ZAR 11.99 each. BUCO lists from ZAR 11.41. Captured 2026-12-29.')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-29', true,
  'manual', 'retail', c.sale_unit, c.supplier, c.url, c.supplier || ': ' || c.note,
  'Roof covering batch 1 (20261230000000).', 'unverified', 'medium', now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
