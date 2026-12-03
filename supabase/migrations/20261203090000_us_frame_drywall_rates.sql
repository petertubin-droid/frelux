-- US framing and drywall rates, read from a live Home Depot listing.
--
-- The United States price book carried paint, sealant, concrete mix and rebar
-- but nothing that builds a US wall: no studs, no sheathing, no gypsum board.
-- A US visitor therefore saw a Nigerian blockwork assembly with dollar signs.
--
-- Prices below were read from the Home Depot product pages on 2026-12-03 at
-- store 21st South, Salt Lake City UT 84115, and each is the single unit price,
-- with the bulk price recorded in the note rather than used:
--
--   stud   2 in x 4 in x 96 in #2 Premium Grade KD-HT      3.98 each  (3.58 at 50+)
--   OSB    7/16 in x 4 ft x 8 ft sheathing panel          12.58 each  (11.95 at 68+)
--   board  1/2 in x 4 ft x 8 ft Sheetrock UltraLight      16.34 each  (13.89 at 60+)
--
-- One store, one date, so the rows are recorded unverified rather than
-- claiming a national rate. A 4x8 sheet covers 2.9729 m2 (32 sq ft), which is
-- the coverage the takeoff engines need.
--
-- Rollback: rollback/20261203090000_us_frame_drywall_rates_rollback.sql

-- ------------------------------------------------------------------ materials
INSERT INTO public.estimation_materials
  (name, slug, category, description, notes, unit_id, pack_size,
   effective_date, is_active, sort_order, last_updated_via)
SELECT v.name, v.slug, v.category, v.description, v.notes,
       (SELECT id FROM public.estimation_units WHERE name = v.unit_name LIMIT 1),
       1, '2026-12-03', true, v.sort_order, 'manual'
FROM (VALUES
  ('Framing stud 2x4x8 (US)', 'us-stud-2x4x8', 'carpentry',
   'Kiln-dried whitewood framing stud, 2 in x 4 in x 96 in, the standard US wall stud.',
   'USD 3.98 each at Home Depot store 21st South, Salt Lake City UT 84115, read 2026-12-03; bulk price USD 3.58 at 50 or more. Single store, so recorded unverified.',
   'pieces', 240),
  ('OSB sheathing 7/16 in 4x8 (US)', 'us-osb-7-16-4x8', 'carpentry',
   'Oriented strand board wall and roof sheathing, 7/16 in x 4 ft x 8 ft, 32 sq ft per sheet.',
   'USD 12.58 per sheet at Home Depot store 21st South, Salt Lake City UT 84115, read 2026-12-03; bulk price USD 11.95 at 68 or more. Covers 2.9729 m2.',
   'sheets', 241),
  ('Gypsum board 1/2 in 4x8 (US)', 'us-drywall-1-2-4x8', 'drywall',
   'USG Sheetrock UltraLight gypsum board, 1/2 in x 4 ft x 8 ft, 32 sq ft per sheet.',
   'USD 16.34 per sheet at Home Depot store 21st South, Salt Lake City UT 84115, read 2026-12-03; 51 cents per sq ft, bulk price USD 13.89 at 60 or more. Covers 2.9729 m2.',
   'sheets', 242)
) AS v(name, slug, category, description, notes, unit_name, sort_order)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  notes = EXCLUDED.notes,
  unit_id = EXCLUDED.unit_id,
  effective_date = EXCLUDED.effective_date,
  is_active = true,
  updated_at = now();

-- -------------------------------------------------------------------- prices
DELETE FROM public.estimation_prices p
USING public.estimation_materials m
WHERE p.ref_id = m.id
  AND p.price_type = 'material'
  AND m.slug IN ('us-stud-2x4x8', 'us-osb-7-16-4x8', 'us-drywall-1-2-4x8');

INSERT INTO public.estimation_prices
  (price_type, ref_id, price, currency, effective_date, notes, is_active,
   price_source, scan_confidence, market, origin, price_kind,
   verification_status, supplier_name, sale_unit, source_url,
   supporting_submissions, promoted_at)
SELECT 'material', m.id, v.price, 'USD', '2026-12-03'::date, v.notes, true,
       'Home Depot product page, store 21st South Salt Lake City UT 84115', 'medium',
       'US', 'manual', 'retail', 'unverified', 'Home Depot', v.sale_unit,
       v.source_url, 1, now()
FROM (VALUES
  ('us-stud-2x4x8', 3.98::numeric,
   'USD 3.98 each for a 2x4x8 KD-HT stud; bulk 3.58 at 50 or more. Read 2026-12-03.',
   'each', 'https://www.homedepot.com/p/2-in-x-4-in-x-96-in-Prime-Kiln-Dried-Whitewood-Stud-161640/305472530'),
  ('us-osb-7-16-4x8', 12.58::numeric,
   'USD 12.58 per 4x8 sheet of 7/16 OSB sheathing; bulk 11.95 at 68 or more. Read 2026-12-03.',
   'sheet', 'https://www.homedepot.com/p/OSB-7-16-Application-as-4ft-X-8-ft-Sheathing-Panel-386081/202106230'),
  ('us-drywall-1-2-4x8', 16.34::numeric,
   'USD 16.34 per 4x8 sheet of 1/2 in gypsum board, 51 cents per sq ft; bulk 13.89 at 60 or more. Read 2026-12-03.',
   'sheet', 'https://www.homedepot.com/p/UltraLight-1-2-in-x-4-ft-x-8-ft-Gypsum-Board-14113411708/204290022')
) AS v(slug, price, notes, sale_unit, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug;

-- ------------------------------------------------------- market price rows
DELETE FROM public.market_material_prices
WHERE market = 'US'
  AND material_slug IN ('us-stud-2x4x8', 'us-osb-7-16-4x8', 'us-drywall-1-2-4x8');

INSERT INTO public.market_material_prices
  (market, market_name, material_id, material_slug, product_name, category,
   brand, specification, unit, currency, current_price, median_price,
   verification_status, supplier_name, source_url, last_scanned_at,
   last_verified_at)
SELECT 'US', 'United States', m.id, v.slug, v.product_name, m.category,
       '', '', v.unit, 'USD', v.price, v.price,
       'unverified', 'Home Depot', v.source_url, now(), NULL
FROM (VALUES
  ('us-stud-2x4x8', 'Framing stud 2x4x8', 3.98::numeric, 'each',
   'https://www.homedepot.com/p/2-in-x-4-in-x-96-in-Prime-Kiln-Dried-Whitewood-Stud-161640/305472530'),
  ('us-osb-7-16-4x8', 'OSB sheathing 7/16 in 4x8', 12.58::numeric, 'sheet',
   'https://www.homedepot.com/p/OSB-7-16-Application-as-4ft-X-8-ft-Sheathing-Panel-386081/202106230'),
  ('us-drywall-1-2-4x8', 'Gypsum board 1/2 in 4x8', 16.34::numeric, 'sheet',
   'https://www.homedepot.com/p/UltraLight-1-2-in-x-4-ft-x-8-ft-Gypsum-Board-14113411708/204290022')
) AS v(slug, product_name, price, unit, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug;

-- --------------------------------------------------------------- role rows
DELETE FROM public.market_material_roles
WHERE market = 'US' AND role IN ('timber-stud', 'drywall-board');

INSERT INTO public.market_material_roles
  (market, role, material_slug, display_name, unit_label, notes,
   is_active, sort_order)
VALUES
  ('US', 'timber-stud', 'us-stud-2x4x8', 'Framing stud 2x4x8', 'each',
   'Home Depot store price read 2026-12-03.', true, 240),
  ('US', 'drywall-board', 'us-drywall-1-2-4x8', 'Gypsum board 1/2 in 4x8', 'sheet',
   'Home Depot store price read 2026-12-03.', true, 241)
ON CONFLICT DO NOTHING;
