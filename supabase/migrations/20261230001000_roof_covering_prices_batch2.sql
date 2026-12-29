-- =========================================================
-- Roof coverings, batch 2: DE, FR, IE, GH, and UK VAT basis
-- =========================================================
-- Same rules as batch 1 (20261230000000): one retailer page per
-- figure, captured 2026-12-29, stored 'unverified' until a second
-- supplier confirms it; a market that does not sell a covering
-- leaves it unpriced.
--
-- VAT: the existing UK and EU price books record shelf prices
-- including VAT, so these do too. Batch 1 stored the two UK figures
-- ex VAT; they are corrected here to the same pages' inc-VAT prices.
-- Ghana has no single shop page with a tile price; its figure is the
-- midpoint of a roofer's published Jan 2026 range, marked low
-- confidence.
-- =========================================================

begin;

update estimation_prices p
set price = 1.76,
    price_source = 'Sydenhams: Marley Modern interlocking concrete tile 420 x 330 mm, 9.9-10.7 a m2, GBP 1.76 inc VAT (GBP 1.47 ex VAT) each. W Madden lists GBP 1.62 inc VAT. Captured 2026-12-29.',
    updated_at = now()
from estimation_materials m
where m.id = p.ref_id and m.slug = 'concrete-roof-tile-per-piece'
  and p.market = 'GB' and p.notes = 'Roof covering batch 1 (20261230000000).';

update estimation_prices p
set price = 2.70,
    price_source = 'Roofing Superstore: Kennack pre-holed standard Spanish natural slate 500 x 250 mm, GBP 2.70 inc VAT each. Range GBP 2.20-2.80 inc VAT across grades. Captured 2026-12-29.',
    updated_at = now()
from estimation_materials m
where m.id = p.ref_id and m.slug = 'natural-slate-per-piece'
  and p.market = 'GB' and p.notes = 'Roof covering batch 1 (20261230000000).';

with capture(market, currency, slug, price, sale_unit, supplier, url, note, confidence) as (values
  ('DE', 'EUR', 'concrete-roof-tile-per-piece', 2.19::numeric, 'each',
   'baustoffshop.de',
   'https://www.baustoffshop.de/braas-frankfurter-pfanne-protegon-matt-granit-betondachstein.html',
   'Braas Frankfurter Pfanne Protegon Betondachstein 330 x 420 mm, 9.7-10.7 a m2, EUR 2.19 inc 19% MwSt each (pack of 40), delivery extra. Bossmann lists EUR 2.24. Captured 2026-12-29.',
   'medium'),
  ('FR', 'EUR', 'concrete-roof-tile-per-piece', 1.49::numeric, 'each',
   'Tecnomat (ex Bricoman)',
   'https://www.tecnomat.fr/produits/tuile-double-romane-beton-brun-monier-450625.html',
   'Monier Double Romane tuile béton, 9.6-11.3 a m2, EUR 1.49 TTC (EUR 1.24 HT) each. Castorama lists Monier Innotech at EUR 2.29. Captured 2026-12-29.',
   'medium'),
  ('IE', 'EUR', 'concrete-roof-tile-per-piece', 2.37::numeric, 'each',
   'SIG Ireland',
   'https://www.sig.ie/c/concrete-tiles-and-ridges/101',
   'Monier Redland Double Roman concrete tile, EUR 2.37 inc VAT each. McMahons lists concrete tiles at EUR 1.80. Captured 2026-12-29.',
   'medium'),
  ('GH', 'GHS', 'stone-coated-tile-per-piece', 55::numeric, 'piece',
   'Djocon Roofing Systems (Accra)',
   'https://djoconroof.com/updated-prices-of-roofing-sheets-in-ghana-2026/',
   'Stone-coated tiles GHS 45-65 a tile (roofer benchmark, Jan 2026); midpoint used. No shop page states a single price. Confirm with a supplier quote.',
   'low')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-29', true,
  'manual', 'retail', c.sale_unit, c.supplier, c.url, c.supplier || ': ' || c.note,
  'Roof covering batch 2 (20261230001000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
