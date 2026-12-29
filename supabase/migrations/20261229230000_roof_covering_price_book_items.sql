-- =========================================================
-- Roof coverings: one price-book item each
-- =========================================================
-- Plan Studio's roof take-off counts asphalt shingles in bundles,
-- concrete interlocking tiles, natural slates and stone-coated steel
-- tiles per piece. Each is a different product from the longspan
-- roofing sheet, so each gets its own shared material record that a
-- market's price book can price. Until a market's book holds a
-- price for one, its covering line is counted but not costed.
--
-- NO prices are seeded here: prices come from each market's own
-- price book, entered and verified by the admin.
-- =========================================================

INSERT INTO estimation_materials (name, slug, category, description, is_active, sort_order) VALUES
  ('Asphalt Shingles (bundle)', 'asphalt-shingle-per-bundle', 'roofing',
   'Asphalt roofing shingles, per bundle (about 3.1 m², a third of a 100 sq ft roofing square). Priced from the market price book.', true, 22),
  ('Concrete Roof Tile', 'concrete-roof-tile-per-piece', 'roofing',
   'Concrete interlocking roof tile, per piece (about 10 per m² at standard gauge). Priced from the market price book.', true, 23),
  ('Natural Slate', 'natural-slate-per-piece', 'roofing',
   'Natural roofing slate 500 x 250 mm, per piece (about 20 per m² at 100 mm headlap). Priced from the market price book.', true, 24),
  ('Stone-coated Steel Roof Tile', 'stone-coated-tile-per-piece', 'roofing',
   'Stone-coated steel roof tile, per piece. Priced from the market price book.', true, 25)
ON CONFLICT (slug) DO NOTHING;
