-- =========================================================
-- Roof coverings, batch 4: concrete tile in SE, NO, DK, FI, CH, NZ
-- =========================================================
-- Same rules as batches 1-3: one retailer page per figure, captured
-- 2026-12-29, stored 'unverified'; single-tile shelf prices including
-- VAT/GST. New Zealand's page quotes + GST, so 15% GST is added.
-- Switzerland's page does not say whether MWST is included, so that
-- row is low confidence. Nordic tiles lay at about 9 a m2, so the
-- take-off's 10 a m2 runs slightly high there.
-- =========================================================

begin;

with capture(market, currency, slug, price, supplier, url, note, confidence) as (values
  ('SE', 'SEK', 'concrete-roof-tile-per-piece', 20.90::numeric, 'Beijer Byggmaterial',
   'https://www.beijerbygg.se/privat/sv/produkter/tak-utemiljo/tak/yttertak/betongpannor/takpanna-palema-yb-2-kup-brun-8-9st-m2-bender-240-120-002460000',
   'Benders Palema 2-kupig betongtakpanna, 8.9 a m2, SEK 20.90 per st (SEK 190 per m2). K-Bygg lists SEK 15. Captured 2026-12-29.', 'medium'),
  ('NO', 'NOK', 'concrete-roof-tile-per-piece', 24.90::numeric, 'Byggmakker',
   'https://www.byggmakker.no/produkt/takstein-protector-normalstein-betong-svart-zanda/6415920387034',
   'BMI Zanda Protector normalstein betong, 9.5-10.5 a m2, NOK 24.90 per stykk. Zanda Arktis NOK 30.20. Captured 2026-12-29.', 'medium'),
  ('DK', 'DKK', 'concrete-roof-tile-per-piece', 26.95::numeric, 'STARK',
   'https://cm.stark.dk/monier-b-c-classic-dobbelt-s-tagsten-sort?id=6320-1873196',
   'Monier B&C Classic Dobbelt-S betontagsten, 9 a m2, DKK 26.95 inkl moms per stk (members DKK 24.25). Captured 2026-12-29.', 'medium'),
  ('FI', 'EUR', 'concrete-roof-tile-per-piece', 1.20::numeric, 'Tiilikatto24',
   'https://tiilikatto24.fi/tuote/lapetiili-benders-palema-musta',
   'Benders Palema betonikattotiili, 8.9-10.8 a m2, EUR 1.20 per kpl. Netrauta sells Palema at EUR 13.40-17.30 per m2. Captured 2026-12-29.', 'medium'),
  ('CH', 'CHF', 'concrete-roof-tile-per-piece', 2.15::numeric, 'EICHER building systems (Jona)',
   'https://www.eicher-systems.ch/de/kategorie/steildach-dachsteine-betonziegel',
   'Braas Frankfurter Pfanne Betondachstein matt Granit, CHF 2.15 per Stück; page does not state whether MWST is included. Captured 2026-12-29.', 'low'),
  ('NZ', 'NZD', 'concrete-roof-tile-per-piece', 11.24::numeric, 'Trowel Trades (Tauranga)',
   'https://www.troweltrades.store/product/634-monier-hacienda-concrete-roof-tile-hapuka-',
   'Monier Hacienda concrete roof tile, NZD 9.77 + GST = NZD 11.24 inc 15% GST per tile. Other Monier profiles NZD 10.40-13.97 + GST. Captured 2026-12-29.', 'medium')
)
insert into estimation_prices (price_type, ref_id, price, currency, market, effective_date, is_active,
  origin, price_kind, sale_unit, supplier_name, source_url, price_source, notes,
  verification_status, scan_confidence, last_scanned_at)
select 'material', m.id, c.price, c.currency, c.market, date '2026-12-29', true,
  'manual', 'retail', 'each', c.supplier, c.url, c.supplier || ': ' || c.note,
  'Roof covering batch 4 (20261230003000).', 'unverified', c.confidence, now()
from capture c
join estimation_materials m on m.slug = c.slug
where not exists (
  select 1 from estimation_prices p
  where p.ref_id = m.id and p.price_type = 'material' and p.market = c.market and p.is_active
);

commit;
