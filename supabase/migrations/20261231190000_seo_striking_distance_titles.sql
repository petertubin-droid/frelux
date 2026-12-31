-- Search visibility batch 2 (2026-12-31): titles and descriptions for guides that
-- rank just off page one. Each title now carries the words people search for,
-- from Search Console (sc-domain:freluxtools.com, 2026-10-01..2026-12-30, query x page).
-- Every claim is a section the article already has; no body text changes.
-- Idempotent: re-running writes the same values.
BEGIN;
-- cement-sand-ratio-screeding-explained: best sand for screed (pos 7.2, 72 impr)
UPDATE public.learn_articles SET meta_title = 'Screed Mix Ratio: Cement, Sand and the Right Sand to Use', meta_description = 'Cement-sand ratios for each screeding coat, why clean, well-graded sand matters, water control and three field tests that keep a wall screed strong.' WHERE slug = 'cement-sand-ratio-screeding-explained' AND status = 'published';
-- complete-guide-wall-screeding-professional: wall screeding / how to screed a wall (pos 9.5-12.9, 160 impr)
UPDATE public.learn_articles SET meta_title = 'How to Screed a Wall: Complete Professional Guide', meta_description = 'How to screed a wall step by step: surface checks, preparation, the cement-sand mix, coat thickness, curing and the paint-ready checks professionals use.' WHERE slug = 'complete-guide-wall-screeding-professional' AND status = 'published';
-- what-is-mineral-stone-paint: mineral stone paint (pos 6.6, 58 impr)
UPDATE public.learn_articles SET meta_title = 'Mineral Stone Paint: What It Is and Where to Use It', meta_description = 'What mineral stone paint is, how it differs from ordinary emulsion, where it works best, honest pros and cons, and what to check when buying.' WHERE slug = 'what-is-mineral-stone-paint' AND status = 'published';
-- stucco-textures-and-finish-options: stucco paint finish (pos 15-17, 79 impr)
UPDATE public.learn_articles SET meta_title = 'Stucco Paint Finish Guide: Textures and Sheen Levels', meta_description = 'Stucco paint finish options: matte, satin, gloss and mirror sheen, texture choices, colour depth, lighting effects, and choosing a finish by room.' WHERE slug = 'stucco-textures-and-finish-options' AND status = 'published';
-- how-paint-colors-affect-mood-and-space-perception: do wall colors affect how a room feels (pos 7.7, 40 impr)
UPDATE public.learn_articles SET meta_title = 'Do Wall Colors Affect How a Room Feels? Color Psychology', meta_description = 'How warm, cool and neutral paint colors change mood and make a room feel bigger or smaller, with practical guidelines for choosing colors for each room.' WHERE slug = 'how-paint-colors-affect-mood-and-space-perception' AND status = 'published';
-- how-to-calculate-screeding-material-quantities: how to calculate materials for wall screeding (pos 7.5)
UPDATE public.learn_articles SET meta_title = 'How to Calculate Wall Screeding Materials: Cement & Sand', meta_description = 'Work out screeding cement, sand and water from wall area and thickness, including wastage and a cost estimate for your market.' WHERE slug = 'how-to-calculate-screeding-material-quantities' AND status = 'published';
-- types-of-pop-ceiling-designs-and-patterns: types of pop ceiling (pos 6.2-7.0, 50 impr)
UPDATE public.learn_articles SET meta_title = 'Types of POP Ceiling: Designs and Patterns by Room', meta_description = 'The main types of POP ceiling, from plain board and cornice borders to tray, stepped and zoned designs, and how to choose one by room height and size.' WHERE slug = 'types-of-pop-ceiling-designs-and-patterns' AND status = 'published';
-- de-masonry-gypsum-overview: german plaster (pos 15.1, 152 impr)
UPDATE public.learn_articles SET meta_title = 'German Plaster: Interior Gypsum Plaster on Masonry Walls', meta_description = 'How German interiors are finished in gypsum plaster: the build-up, setting versus drying, surface classes, why it stays out of wet areas and the standards.' WHERE slug = 'de-masonry-gypsum-overview' AND status = 'published';
-- ca-icf-overview: icf blocks canada / insulated concrete forms canada (pos 36, 417 impr)
UPDATE public.learn_articles SET meta_title = 'ICF Blocks in Canada: Insulated Concrete Forms Guide', meta_description = 'What insulated concrete form (ICF) blocks are, why Canadians build basements with them, how the assembly works, the code frame and how it compares with wood.' WHERE slug = 'ca-icf-overview' AND status = 'published';
COMMIT;
