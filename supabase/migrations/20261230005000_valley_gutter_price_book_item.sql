-- =========================================================
-- Valley gutter: its own price-book item
-- =========================================================
-- Plan Studio's roof take-off measures the valleys along their
-- creases (roof-parametric.ts) and lists a valley gutter line, but
-- the book had nothing to price it from, so every valley was counted
-- and never costed. A valley gutter is a pressed metal (or GRP)
-- trough laid under the two slopes, sold by the metre or in fixed
-- lengths; it is a different product from the eaves gutter and from
-- ridge capping, so it gets its own shared material record.
--
-- NO prices are seeded here; sourced market prices follow in
-- 20261230006000.
-- =========================================================

INSERT INTO estimation_materials (name, slug, category, description, is_active, sort_order) VALUES
  ('Valley Gutter (per metre)', 'valley-gutter-per-meter', 'roofing',
   'Valley gutter / valley flashing laid where two roof slopes meet, per metre of valley. Priced from the market price book.', true, 26)
ON CONFLICT (slug) DO NOTHING;
