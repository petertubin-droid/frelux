-- =========================================================
-- FRELUX DISCUSSIONS: SEARCH-FOCUSED BOARDS AND THREADS
--
-- The six boards and 24 starting threads keep their subjects but now use the
-- words people type into Google ("how much is a bag of cement in Nigeria
-- today", "cost of building a house in Nigeria") in their names,
-- descriptions, titles and URLs.
--
-- Every old board and thread URL is recorded in discussion_redirects, so a
-- link or bookmark to the old address lands on the new one.
--
-- Idempotent: each rename matches the old slug only; redirects upsert.
-- =========================================================

CREATE TABLE IF NOT EXISTS public.discussion_redirects (
  from_path  text PRIMARY KEY CHECK (from_path ~ '^/discussions/[a-z0-9/-]+$'),
  to_path    text NOT NULL CHECK (to_path ~ '^/discussions/[a-z0-9/-]+$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_path <> to_path)
);

COMMENT ON TABLE public.discussion_redirects IS
  'Old Discussions URLs and where they moved. Public to read so visitors and crawlers following an old link reach the new page.';

ALTER TABLE public.discussion_redirects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS discussion_redirects_read ON public.discussion_redirects;
CREATE POLICY discussion_redirects_read ON public.discussion_redirects
  FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.discussion_redirects TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.discussion_redirects FROM anon, authenticated;


-- Boards
UPDATE public.discussion_boards
   SET slug = 'building-material-prices', name = 'Building Material Prices in Nigeria: Cement, Rods, Sand, Blocks', description = 'Today''s prices of cement, iron rods, sharp sand, granite, blocks and roofing sheets in Lagos, Abuja, Port Harcourt, Owerri and every state. Post the price, the market and the date you paid it.'
 WHERE country_code = 'NG' AND slug = 'material-prices';
UPDATE public.discussion_boards
   SET slug = 'building-problems-and-solutions', name = 'Building Problems & Solutions: Damp, Cracks, Roof Leaks', description = 'Rising damp, wall cracks, roof leaks, weak foundations and waterlogged soil on Nigerian building sites. Describe the problem, the site and what you have tried, and get answers from builders and engineers.'
 WHERE country_code = 'NG' AND slug = 'site-challenges';
UPDATE public.discussion_boards
   SET slug = 'cost-of-building-a-house-in-nigeria', name = 'Cost of Building a House in Nigeria: Project Diaries', description = 'Real costs of building a bungalow or duplex in Nigeria, stage by stage from foundation to roofing and finishing, shared by people building right now.'
 WHERE country_code = 'NG' AND slug = 'project-diaries';
UPDATE public.discussion_boards
   SET slug = 'builder-and-contractor-reviews', name = 'Builder, Contractor & Artisan Reviews in Nigeria', description = 'Reviews and recommendations of builders, contractors, tilers, masons, electricians and plumbers across Nigeria: hiring experiences, payment schedules and red flags, with the city they work in.'
 WHERE country_code = 'NG' AND slug = 'artisan-reviews';
UPDATE public.discussion_boards
   SET slug = 'house-design-and-finishing', name = 'House Design & Finishing: POP, Tiles, Paint, Solar', description = 'House plans and designs, POP ceilings, tiling, painting, windows, solar and inverter setups for Nigerian homes. Ask about a detail or show how yours came out.'
 WHERE country_code = 'NG' AND slug = 'design-finishing';
UPDATE public.discussion_boards
   SET slug = 'land-documents-and-building-approval', name = 'Land Documents & Building Approval: C of O, Survey, Permits', description = 'C of O, Governor''s Consent, survey plans, building plan approval and setback rules in Nigeria. Which office, which documents, and how long it took in your state.'
 WHERE country_code = 'NG' AND slug = 'land-legal';

-- Threads (title and slug; the body is unchanged)
UPDATE public.discussion_threads t
   SET title = 'How much is a trip of sharp sand in Nigeria this week? Prices by state', slug = 'how-much-is-a-trip-of-sharp-sand-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-material-prices'
   AND t.slug = 'what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week';
UPDATE public.discussion_threads t
   SET title = 'How much is a bag of cement in Nigeria today? Depot vs retailer prices', slug = 'how-much-is-a-bag-of-cement-in-nigeria-today'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-material-prices'
   AND t.slug = 'cement-price-per-bag-depot-against-retailer-what-are-you-paying';
UPDATE public.discussion_threads t
   SET title = 'Price of iron rods in Nigeria: sold per tonne or per length?', slug = 'price-of-iron-rods-in-nigeria-per-tonne-or-per-length'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-material-prices'
   AND t.slug = 'iron-rods-sold-by-weight-or-by-length-where-you-buy';
UPDATE public.discussion_threads t
   SET title = 'Stone-coated vs longspan roofing sheets in Nigeria: which costs less per m²?', slug = 'stone-coated-vs-longspan-roofing-sheets-nigeria-cost-per-square-metre'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-material-prices'
   AND t.slug = 'stone-coated-against-longspan-how-do-you-compare-them-per-square-metre';
UPDATE public.discussion_threads t
   SET title = 'How to stop rising damp on ground floor walls in Nigeria', slug = 'how-to-stop-rising-damp-on-ground-floor-walls'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-problems-and-solutions'
   AND t.slug = 'damp-rising-up-a-ground-floor-wall-how-did-you-find-the-source';
UPDATE public.discussion_threads t
   SET title = 'Building a foundation on waterlogged laterite soil: what works?', slug = 'foundation-on-waterlogged-laterite-soil-what-works'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-problems-and-solutions'
   AND t.slug = 'foundation-on-laterite-that-holds-water-what-worked';
UPDATE public.discussion_threads t
   SET title = 'Roof leaking only in heavy wind and rain: how to find the cause', slug = 'roof-leaking-in-heavy-wind-and-rain-how-to-find-the-cause'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-problems-and-solutions'
   AND t.slug = 'roof-leak-that-only-shows-after-heavy-wind-where-do-you-start';
UPDATE public.discussion_threads t
   SET title = 'Cracks above doors and windows: settlement or a failed lintel?', slug = 'cracks-above-doors-and-windows-settlement-or-lintel'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'building-problems-and-solutions'
   AND t.slug = 'cracks-above-a-door-opening-settlement-or-lintel';
UPDATE public.discussion_threads t
   SET title = 'Cost of building a house in Nigeria: what to record at each stage, foundation to finishing', slug = 'cost-of-building-a-house-in-nigeria-stage-by-stage-breakdown'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'cost-of-building-a-house-in-nigeria'
   AND t.slug = 'foundation-to-finishing-what-should-a-cost-breakdown-record-at-each-stage';
UPDATE public.discussion_threads t
   SET title = 'What to photograph before casting a slab: lessons from building in Nigeria', slug = 'what-to-photograph-before-casting-a-slab'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'cost-of-building-a-house-in-nigeria'
   AND t.slug = 'what-i-wish-i-had-photographed-before-the-slab-was-cast';
UPDATE public.discussion_threads t
   SET title = 'How to track building expenses from foundation to finishing', slug = 'how-to-track-building-expenses-from-foundation-to-finishing'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'cost-of-building-a-house-in-nigeria'
   AND t.slug = 'how-do-you-keep-a-running-record-of-site-spending-that-survives-the-project';
UPDATE public.discussion_threads t
   SET title = 'Contractor stage payment schedule in Nigeria: how should you pay?', slug = 'contractor-stage-payment-schedule-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'cost-of-building-a-house-in-nigeria'
   AND t.slug = 'stage-payments-to-a-contractor-what-did-your-schedule-look-like';
UPDATE public.discussion_threads t
   SET title = 'How to review an artisan or contractor in Nigeria: what to include', slug = 'how-to-review-an-artisan-or-contractor-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'builder-and-contractor-reviews'
   AND t.slug = 'what-should-a-review-of-an-artisan-include-to-be-useful-to-the-next-person';
UPDATE public.discussion_threads t
   SET title = 'Red flags when hiring a tiler in Nigeria', slug = 'red-flags-when-hiring-a-tiler-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'builder-and-contractor-reviews'
   AND t.slug = 'red-flags-when-hiring-a-tiler-what-have-you-seen';
UPDATE public.discussion_threads t
   SET title = 'How to check a contractor''s past work before paying a deposit', slug = 'how-to-check-a-contractors-past-work-before-paying'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'builder-and-contractor-reviews'
   AND t.slug = 'how-do-you-check-a-contractors-previous-site-before-you-pay';
UPDATE public.discussion_threads t
   SET title = 'Recommending a good builder in Nigeria: how to write a useful review', slug = 'recommending-a-good-builder-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'builder-and-contractor-reviews'
   AND t.slug = 'recommendations-how-do-you-describe-a-good-experience-without-naming-a-price';
UPDATE public.discussion_threads t
   SET title = 'POP ceiling installation checklist: what to check before the boards go up', slug = 'pop-ceiling-installation-checklist'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'house-design-and-finishing'
   AND t.slug = 'pop-ceiling-what-did-you-check-before-the-boards-went-up';
UPDATE public.discussion_threads t
   SET title = 'Bathroom floor tiling: how to get the slope to the drain right', slug = 'bathroom-floor-tiling-slope-to-drain'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'house-design-and-finishing'
   AND t.slug = 'tiling-a-wet-room-what-goes-wrong-at-the-fall';
UPDATE public.discussion_threads t
   SET title = 'How much paint do I need? Why the coverage on the bucket doesn''t match your wall', slug = 'how-much-paint-do-i-need-paint-coverage'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'house-design-and-finishing'
   AND t.slug = 'paint-coverage-why-does-the-tins-figure-not-match-your-wall';
UPDATE public.discussion_threads t
   SET title = 'Solar panel and inverter installation for a Nigerian home: what the plan should include', slug = 'solar-panel-and-inverter-installation-nigerian-home'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'house-design-and-finishing'
   AND t.slug = 'solar-and-inverter-on-a-nigerian-roof-what-should-the-plan-include';
UPDATE public.discussion_threads t
   SET title = 'C of O vs Governor''s Consent vs survey plan: what each land document is for', slug = 'c-of-o-vs-governors-consent-vs-survey-plan'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'land-documents-and-building-approval'
   AND t.slug = 'c-of-o-governors-consent-and-a-survey-plan-what-each-one-is-for';
UPDATE public.discussion_threads t
   SET title = 'How to get building plan approval in Nigeria: offices and documents by state', slug = 'how-to-get-building-plan-approval-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'land-documents-and-building-approval'
   AND t.slug = 'building-approval-in-your-state-which-office-and-which-documents';
UPDATE public.discussion_threads t
   SET title = 'How to verify a survey plan before buying land in Nigeria', slug = 'how-to-verify-a-survey-plan-before-buying-land-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'land-documents-and-building-approval'
   AND t.slug = 'what-do-you-check-in-a-survey-plan-before-you-buy-a-plot';
UPDATE public.discussion_threads t
   SET title = 'Building setback rules in Nigeria: how are they enforced?', slug = 'building-setback-rules-in-nigeria'
  FROM public.discussion_boards b
 WHERE b.id = t.board_id AND b.country_code = 'NG' AND b.slug = 'land-documents-and-building-approval'
   AND t.slug = 'setback-enforcement-what-has-been-your-experience';

-- Old URLs
INSERT INTO public.discussion_redirects (from_path, to_path) VALUES
  ('/discussions/nigeria/material-prices', '/discussions/nigeria/building-material-prices'),
  ('/discussions/nigeria/material-prices/new', '/discussions/nigeria/building-material-prices/new'),
  ('/discussions/nigeria/site-challenges', '/discussions/nigeria/building-problems-and-solutions'),
  ('/discussions/nigeria/site-challenges/new', '/discussions/nigeria/building-problems-and-solutions/new'),
  ('/discussions/nigeria/project-diaries', '/discussions/nigeria/cost-of-building-a-house-in-nigeria'),
  ('/discussions/nigeria/project-diaries/new', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/new'),
  ('/discussions/nigeria/artisan-reviews', '/discussions/nigeria/builder-and-contractor-reviews'),
  ('/discussions/nigeria/artisan-reviews/new', '/discussions/nigeria/builder-and-contractor-reviews/new'),
  ('/discussions/nigeria/design-finishing', '/discussions/nigeria/house-design-and-finishing'),
  ('/discussions/nigeria/design-finishing/new', '/discussions/nigeria/house-design-and-finishing/new'),
  ('/discussions/nigeria/land-legal', '/discussions/nigeria/land-documents-and-building-approval'),
  ('/discussions/nigeria/land-legal/new', '/discussions/nigeria/land-documents-and-building-approval/new'),
  ('/discussions/nigeria/material-prices/what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week', '/discussions/nigeria/building-material-prices/how-much-is-a-trip-of-sharp-sand-in-nigeria'),
  ('/discussions/nigeria/building-material-prices/what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week', '/discussions/nigeria/building-material-prices/how-much-is-a-trip-of-sharp-sand-in-nigeria'),
  ('/discussions/nigeria/material-prices/cement-price-per-bag-depot-against-retailer-what-are-you-paying', '/discussions/nigeria/building-material-prices/how-much-is-a-bag-of-cement-in-nigeria-today'),
  ('/discussions/nigeria/building-material-prices/cement-price-per-bag-depot-against-retailer-what-are-you-paying', '/discussions/nigeria/building-material-prices/how-much-is-a-bag-of-cement-in-nigeria-today'),
  ('/discussions/nigeria/material-prices/iron-rods-sold-by-weight-or-by-length-where-you-buy', '/discussions/nigeria/building-material-prices/price-of-iron-rods-in-nigeria-per-tonne-or-per-length'),
  ('/discussions/nigeria/building-material-prices/iron-rods-sold-by-weight-or-by-length-where-you-buy', '/discussions/nigeria/building-material-prices/price-of-iron-rods-in-nigeria-per-tonne-or-per-length'),
  ('/discussions/nigeria/material-prices/stone-coated-against-longspan-how-do-you-compare-them-per-square-metre', '/discussions/nigeria/building-material-prices/stone-coated-vs-longspan-roofing-sheets-nigeria-cost-per-square-metre'),
  ('/discussions/nigeria/building-material-prices/stone-coated-against-longspan-how-do-you-compare-them-per-square-metre', '/discussions/nigeria/building-material-prices/stone-coated-vs-longspan-roofing-sheets-nigeria-cost-per-square-metre'),
  ('/discussions/nigeria/site-challenges/damp-rising-up-a-ground-floor-wall-how-did-you-find-the-source', '/discussions/nigeria/building-problems-and-solutions/how-to-stop-rising-damp-on-ground-floor-walls'),
  ('/discussions/nigeria/building-problems-and-solutions/damp-rising-up-a-ground-floor-wall-how-did-you-find-the-source', '/discussions/nigeria/building-problems-and-solutions/how-to-stop-rising-damp-on-ground-floor-walls'),
  ('/discussions/nigeria/site-challenges/foundation-on-laterite-that-holds-water-what-worked', '/discussions/nigeria/building-problems-and-solutions/foundation-on-waterlogged-laterite-soil-what-works'),
  ('/discussions/nigeria/building-problems-and-solutions/foundation-on-laterite-that-holds-water-what-worked', '/discussions/nigeria/building-problems-and-solutions/foundation-on-waterlogged-laterite-soil-what-works'),
  ('/discussions/nigeria/site-challenges/roof-leak-that-only-shows-after-heavy-wind-where-do-you-start', '/discussions/nigeria/building-problems-and-solutions/roof-leaking-in-heavy-wind-and-rain-how-to-find-the-cause'),
  ('/discussions/nigeria/building-problems-and-solutions/roof-leak-that-only-shows-after-heavy-wind-where-do-you-start', '/discussions/nigeria/building-problems-and-solutions/roof-leaking-in-heavy-wind-and-rain-how-to-find-the-cause'),
  ('/discussions/nigeria/site-challenges/cracks-above-a-door-opening-settlement-or-lintel', '/discussions/nigeria/building-problems-and-solutions/cracks-above-doors-and-windows-settlement-or-lintel'),
  ('/discussions/nigeria/building-problems-and-solutions/cracks-above-a-door-opening-settlement-or-lintel', '/discussions/nigeria/building-problems-and-solutions/cracks-above-doors-and-windows-settlement-or-lintel'),
  ('/discussions/nigeria/project-diaries/foundation-to-finishing-what-should-a-cost-breakdown-record-at-each-stage', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/cost-of-building-a-house-in-nigeria-stage-by-stage-breakdown'),
  ('/discussions/nigeria/cost-of-building-a-house-in-nigeria/foundation-to-finishing-what-should-a-cost-breakdown-record-at-each-stage', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/cost-of-building-a-house-in-nigeria-stage-by-stage-breakdown'),
  ('/discussions/nigeria/project-diaries/what-i-wish-i-had-photographed-before-the-slab-was-cast', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/what-to-photograph-before-casting-a-slab'),
  ('/discussions/nigeria/cost-of-building-a-house-in-nigeria/what-i-wish-i-had-photographed-before-the-slab-was-cast', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/what-to-photograph-before-casting-a-slab'),
  ('/discussions/nigeria/project-diaries/how-do-you-keep-a-running-record-of-site-spending-that-survives-the-project', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/how-to-track-building-expenses-from-foundation-to-finishing'),
  ('/discussions/nigeria/cost-of-building-a-house-in-nigeria/how-do-you-keep-a-running-record-of-site-spending-that-survives-the-project', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/how-to-track-building-expenses-from-foundation-to-finishing'),
  ('/discussions/nigeria/project-diaries/stage-payments-to-a-contractor-what-did-your-schedule-look-like', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/contractor-stage-payment-schedule-in-nigeria'),
  ('/discussions/nigeria/cost-of-building-a-house-in-nigeria/stage-payments-to-a-contractor-what-did-your-schedule-look-like', '/discussions/nigeria/cost-of-building-a-house-in-nigeria/contractor-stage-payment-schedule-in-nigeria'),
  ('/discussions/nigeria/artisan-reviews/what-should-a-review-of-an-artisan-include-to-be-useful-to-the-next-person', '/discussions/nigeria/builder-and-contractor-reviews/how-to-review-an-artisan-or-contractor-in-nigeria'),
  ('/discussions/nigeria/builder-and-contractor-reviews/what-should-a-review-of-an-artisan-include-to-be-useful-to-the-next-person', '/discussions/nigeria/builder-and-contractor-reviews/how-to-review-an-artisan-or-contractor-in-nigeria'),
  ('/discussions/nigeria/artisan-reviews/red-flags-when-hiring-a-tiler-what-have-you-seen', '/discussions/nigeria/builder-and-contractor-reviews/red-flags-when-hiring-a-tiler-in-nigeria'),
  ('/discussions/nigeria/builder-and-contractor-reviews/red-flags-when-hiring-a-tiler-what-have-you-seen', '/discussions/nigeria/builder-and-contractor-reviews/red-flags-when-hiring-a-tiler-in-nigeria'),
  ('/discussions/nigeria/artisan-reviews/how-do-you-check-a-contractors-previous-site-before-you-pay', '/discussions/nigeria/builder-and-contractor-reviews/how-to-check-a-contractors-past-work-before-paying'),
  ('/discussions/nigeria/builder-and-contractor-reviews/how-do-you-check-a-contractors-previous-site-before-you-pay', '/discussions/nigeria/builder-and-contractor-reviews/how-to-check-a-contractors-past-work-before-paying'),
  ('/discussions/nigeria/artisan-reviews/recommendations-how-do-you-describe-a-good-experience-without-naming-a-price', '/discussions/nigeria/builder-and-contractor-reviews/recommending-a-good-builder-in-nigeria'),
  ('/discussions/nigeria/builder-and-contractor-reviews/recommendations-how-do-you-describe-a-good-experience-without-naming-a-price', '/discussions/nigeria/builder-and-contractor-reviews/recommending-a-good-builder-in-nigeria'),
  ('/discussions/nigeria/design-finishing/pop-ceiling-what-did-you-check-before-the-boards-went-up', '/discussions/nigeria/house-design-and-finishing/pop-ceiling-installation-checklist'),
  ('/discussions/nigeria/house-design-and-finishing/pop-ceiling-what-did-you-check-before-the-boards-went-up', '/discussions/nigeria/house-design-and-finishing/pop-ceiling-installation-checklist'),
  ('/discussions/nigeria/design-finishing/tiling-a-wet-room-what-goes-wrong-at-the-fall', '/discussions/nigeria/house-design-and-finishing/bathroom-floor-tiling-slope-to-drain'),
  ('/discussions/nigeria/house-design-and-finishing/tiling-a-wet-room-what-goes-wrong-at-the-fall', '/discussions/nigeria/house-design-and-finishing/bathroom-floor-tiling-slope-to-drain'),
  ('/discussions/nigeria/design-finishing/paint-coverage-why-does-the-tins-figure-not-match-your-wall', '/discussions/nigeria/house-design-and-finishing/how-much-paint-do-i-need-paint-coverage'),
  ('/discussions/nigeria/house-design-and-finishing/paint-coverage-why-does-the-tins-figure-not-match-your-wall', '/discussions/nigeria/house-design-and-finishing/how-much-paint-do-i-need-paint-coverage'),
  ('/discussions/nigeria/design-finishing/solar-and-inverter-on-a-nigerian-roof-what-should-the-plan-include', '/discussions/nigeria/house-design-and-finishing/solar-panel-and-inverter-installation-nigerian-home'),
  ('/discussions/nigeria/house-design-and-finishing/solar-and-inverter-on-a-nigerian-roof-what-should-the-plan-include', '/discussions/nigeria/house-design-and-finishing/solar-panel-and-inverter-installation-nigerian-home'),
  ('/discussions/nigeria/land-legal/c-of-o-governors-consent-and-a-survey-plan-what-each-one-is-for', '/discussions/nigeria/land-documents-and-building-approval/c-of-o-vs-governors-consent-vs-survey-plan'),
  ('/discussions/nigeria/land-documents-and-building-approval/c-of-o-governors-consent-and-a-survey-plan-what-each-one-is-for', '/discussions/nigeria/land-documents-and-building-approval/c-of-o-vs-governors-consent-vs-survey-plan'),
  ('/discussions/nigeria/land-legal/building-approval-in-your-state-which-office-and-which-documents', '/discussions/nigeria/land-documents-and-building-approval/how-to-get-building-plan-approval-in-nigeria'),
  ('/discussions/nigeria/land-documents-and-building-approval/building-approval-in-your-state-which-office-and-which-documents', '/discussions/nigeria/land-documents-and-building-approval/how-to-get-building-plan-approval-in-nigeria'),
  ('/discussions/nigeria/land-legal/what-do-you-check-in-a-survey-plan-before-you-buy-a-plot', '/discussions/nigeria/land-documents-and-building-approval/how-to-verify-a-survey-plan-before-buying-land-in-nigeria'),
  ('/discussions/nigeria/land-documents-and-building-approval/what-do-you-check-in-a-survey-plan-before-you-buy-a-plot', '/discussions/nigeria/land-documents-and-building-approval/how-to-verify-a-survey-plan-before-buying-land-in-nigeria'),
  ('/discussions/nigeria/land-legal/setback-enforcement-what-has-been-your-experience', '/discussions/nigeria/land-documents-and-building-approval/building-setback-rules-in-nigeria'),
  ('/discussions/nigeria/land-documents-and-building-approval/setback-enforcement-what-has-been-your-experience', '/discussions/nigeria/land-documents-and-building-approval/building-setback-rules-in-nigeria')
ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path;
