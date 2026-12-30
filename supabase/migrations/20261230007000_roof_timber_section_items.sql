-- =========================================================
-- Roof timber: one price-book item per sawn section
-- =========================================================
-- Plan Studio's roof take-off prices each framing member in its own
-- section (src/lib/plans/timber-sections.ts): a tie beam, hip rafter
-- or ridge is a 50 x 150 mm (2 x 6) or deeper, never the 50 x 100 mm
-- (2 x 4) rafter. Each section gets its own shared material record so
-- a market's book can price it as the timber yard sells it.
--
-- 50 x 100 mm stays the existing 'timber-per-m' item. Until a market's
-- book holds a price for one of these, the take-off prices it from
-- 'timber-per-m' scaled by cross-section and says so on the line.
--
-- NO prices are seeded here.
-- =========================================================

INSERT INTO estimation_materials (name, slug, category, description, is_active, sort_order) VALUES
  ('Timber 50 x 75 mm (2 x 3)', 'timber-50x75-per-m', 'timber',
   'Sawn softwood 50 x 75 mm (2 x 3), per linear metre. Priced from the market price book.', true, 15),
  ('Timber 50 x 150 mm (2 x 6)', 'timber-50x150-per-m', 'timber',
   'Sawn softwood 50 x 150 mm (2 x 6), per linear metre. Priced from the market price book.', true, 16),
  ('Timber 50 x 175 mm (2 x 7)', 'timber-50x175-per-m', 'timber',
   'Sawn softwood 50 x 175 mm (2 x 7), per linear metre. Priced from the market price book.', true, 17),
  ('Timber 50 x 200 mm (2 x 8)', 'timber-50x200-per-m', 'timber',
   'Sawn softwood 50 x 200 mm (2 x 8), per linear metre. Priced from the market price book.', true, 18),
  ('Timber 50 x 225 mm (2 x 9)', 'timber-50x225-per-m', 'timber',
   'Sawn softwood 50 x 225 mm (2 x 9), per linear metre. Priced from the market price book.', true, 19),
  ('Timber 75 x 200 mm (3 x 8)', 'timber-75x200-per-m', 'timber',
   'Sawn softwood 75 x 200 mm (3 x 8), per linear metre. Priced from the market price book.', true, 20),
  ('Timber 75 x 225 mm (3 x 9)', 'timber-75x225-per-m', 'timber',
   'Sawn softwood 75 x 225 mm (3 x 9), per linear metre. Priced from the market price book.', true, 21)
ON CONFLICT (slug) DO NOTHING;
