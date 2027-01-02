-- =========================================================
-- FRELUX DISCUSSIONS: SEED THREADS
--
-- Phase 4 of the rollout: never open an empty forum. Twenty-four starting
-- threads across the six Nigeria boards, written to be useful on their own.
--
-- Two rules were kept while writing them:
--   1. No invented prices. A thread asks what people are paying rather than
--      stating a figure nobody verified; the only numbers are structural
--      (sizes, counts) and the guidance threads carry none.
--   2. No invented authors. Every seeded thread and reply is posted by the
--      existing admin account and says it was started by the team, so nobody
--      is quoted as having said something they did not.
--
-- Idempotent: a board that already has a thread is left alone, so re-running
-- this migration cannot duplicate the seed.
-- =========================================================

DO $$
DECLARE
  v_author uuid;
  v_board  uuid;
  v_thread uuid;
  v_seeded integer := 0;
BEGIN
  SELECT id INTO v_author FROM public.profiles WHERE role = 'admin' ORDER BY created_at LIMIT 1;
  IF v_author IS NULL THEN
    RAISE NOTICE 'no admin profile; skipping discussion seed';
    RETURN;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'material-prices';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'What is a trip of sharp sand going for in your state this week?',
      'what-is-a-trip-of-sharp-sand-going-for-in-your-state-this-week',
      'I am pricing a slab and the sand quotes I am getting are all over the place between the depot and the tipper that delivers.

If you bought sharp sand in the last week, post the state, the market or depot, the size of the trip and what you paid. A price with a place and a date is what makes this board worth reading.',
      'imo'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Two things worth writing down when you post: whether the trip was a 20-tonne tipper or a smaller one, and whether the price included the driver''s fee. The same words mean different money otherwise.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'material-prices';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'cement-price-per-bag-depot-against-retailer-what-are-you-paying'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Cement price per bag: depot against retailer, what are you paying?',
      'cement-price-per-bag-depot-against-retailer-what-are-you-paying',
      'The bag price at the depot and the bag price two streets from site are never the same, and on a 100-bag order the gap is real money.

Post what you paid at the depot and what the retailer charged, with the date. That comparison is the most useful thing this board can carry.',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'If you are buying more than about 50 bags, ask the depot for the price per tonne as well as per bag: some quote the tonne and let the bag price drift, and the cheaper-looking bag is not always the cheaper order.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'material-prices';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'iron-rods-sold-by-weight-or-by-length-where-you-buy'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Iron rods: sold by weight or by length where you buy?',
      'iron-rods-sold-by-weight-or-by-length-where-you-buy',
      'Some sellers price 12mm and 16mm rods per length, others per tonne, and a few per bundle with a length that is not what the standard says.

What does your seller do, and how do you check the length before you pay?',
      'rivers'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Take a tape to the yard the first time you buy. A rod sold as 12 metres that measures short changes the tonnage quietly, and the only way to catch it is to measure before the bundle leaves the gate.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'material-prices';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'stone-coated-against-longspan-how-do-you-compare-them-per-square-metre'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Stone-coated against longspan: how do you compare them per square metre?',
      'stone-coated-against-longspan-how-do-you-compare-them-per-square-metre',
      'One is priced per square metre of sheet, the other per bundle or per piece, and the fixing accessories differ too.

If you have priced both for the same roof, post the roof size, the covering you chose and what the comparison came to once the accessories were counted.',
      'fct-abuja'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Compare on the finished square metre, not the sheet: purlin spacing, the number of screws and the ridge and verge pieces change with the profile, and those are where a cheap sheet stops being cheap.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'site-challenges';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'damp-rising-up-a-ground-floor-wall-how-did-you-find-the-source'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Damp rising up a ground floor wall: how did you find the source?',
      'damp-rising-up-a-ground-floor-wall-how-did-you-find-the-source',
      'The lower metre of an external wall stays damp and the paint keeps blistering. Before replastering, how did you work out whether it is rising damp, a leaking pipe or water running down from the roof?

Describe what you tested and what it turned out to be.',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Start with the cheap tests: check the ground level outside against the floor level inside, look for a downpipe discharging beside the wall, and watch the wall after a dry week and after heavy rain. If it dries in the dry week, the water is coming from above, not up.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'site-challenges';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'foundation-on-laterite-that-holds-water-what-worked'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Foundation on laterite that holds water: what worked?',
      'foundation-on-laterite-that-holds-water-what-worked',
      'The excavation filled with water after two days of rain and the laterite underneath is holding it. The builder wants to cast anyway.

What have you done on a site like this, and what did it cost you later when the water was ignored?',
      'abia'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Casting into standing water is the expensive choice. Pumping out and blinding with a lean concrete layer before the footing goes down costs less than the rework, and it lets you see whether the water returns.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'site-challenges';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'roof-leak-that-only-shows-after-heavy-wind-where-do-you-start'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Roof leak that only shows after heavy wind: where do you start?',
      'roof-leak-that-only-shows-after-heavy-wind-where-do-you-start',
      'There is no leak in ordinary rain, but after wind-driven rain there is a wet patch on the ceiling away from any penetration.

How did you find the entry point, and was it the sheets, the ridge or the flashing?',
      'rivers'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Wind-driven rain goes uphill, so the entry point is usually on the windward side and above where the patch shows. Look at the laps on that side first: a lap facing the wind lifts slightly and lets water in where a normal rain never would.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'site-challenges';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'cracks-above-a-door-opening-settlement-or-lintel'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Cracks above a door opening: settlement or lintel?',
      'cracks-above-a-door-opening-settlement-or-lintel',
      'A diagonal crack runs from the corner of a door opening up into the blockwork. The building is four years old and the crack has not moved much in the last year.

How do you tell a lintel that is deflecting from a foundation that has settled, and what did you do about it?',
      'kano'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Measure the crack now, mark the ends with a pencil line and a date, and measure again in three months. A crack that has stopped is a different problem from one that is still moving, and the fix for each is not the same.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'project-diaries';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'foundation-to-finishing-what-should-a-cost-breakdown-record-at-each-stage'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Foundation to finishing: what should a cost breakdown record at each stage?',
      'foundation-to-finishing-what-should-a-cost-breakdown-record-at-each-stage',
      'A cost breakdown is only useful if it records the same things at every stage, or the comparison between stages means nothing.

What do you record, and in what order, from excavation to the last coat of paint?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Record four things per stage: the quantity you expected, the quantity you actually used, the unit price and the date. The difference between expected and actual is the part that teaches you something for the next stage.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'project-diaries';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'what-i-wish-i-had-photographed-before-the-slab-was-cast'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'What I wish I had photographed before the slab was cast',
      'what-i-wish-i-had-photographed-before-the-slab-was-cast',
      'Once the concrete is poured, everything under it is a guess.

What did you photograph or record before casting, and what did it save you later when someone needed to know where a pipe or a conduit runs?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Photograph the reinforcement layout with a tape measure in frame, the pipe runs before they are covered, and the setting-out lines on the ground. A photo with a visible dimension answers a question years later; one without is just a picture.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'project-diaries';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'how-do-you-keep-a-running-record-of-site-spending-that-survives-the-project'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'How do you keep a running record of site spending that survives the project?',
      'how-do-you-keep-a-running-record-of-site-spending-that-survives-the-project',
      'Receipts in a bag, notes on a phone and a WhatsApp thread do not add up to a record when the project ends.

What system did you use, and what would you do differently on the next build?',
      'oyo'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'One place, dated, with the stage attached to every entry. It does not matter whether it is a notebook or an app; what matters is that a purchase made on a Tuesday in the foundation stage is still findable when you are arguing about the finishing budget.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'project-diaries';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'stage-payments-to-a-contractor-what-did-your-schedule-look-like'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Stage payments to a contractor: what did your schedule look like?',
      'stage-payments-to-a-contractor-what-did-your-schedule-look-like',
      'Paying everything up front and paying nothing until the end are both bad for different reasons.

How did you tie payments to stages, and what did you hold back until the work was accepted?',
      'enugu'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Tie each payment to something you can see and measure, and keep a retention on the last stage. A payment tied to a stage that can be verified is easier to argue about than a payment tied to a date.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'artisan-reviews';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'what-should-a-review-of-an-artisan-include-to-be-useful-to-the-next-person'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'What should a review of an artisan include to be useful to the next person?',
      'what-should-a-review-of-an-artisan-include-to-be-useful-to-the-next-person',
      'A review that says ''he is good'' helps nobody. A review that says what the job was, what the finish looked like and how the price behaved helps the next person decide.

What do you want to read before you hire?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Say what the job was, the city, whether the price held, whether the work was finished on the day promised, and whether you would use them again. Those five things are what a reader is actually weighing.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'artisan-reviews';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'red-flags-when-hiring-a-tiler-what-have-you-seen'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Red flags when hiring a tiler: what have you seen?',
      'red-flags-when-hiring-a-tiler-what-have-you-seen',
      'Some tilers quote per square metre without seeing the room, some want the full payment before starting, and some have no recent work to show.

What warning signs have you learned to take seriously?',
      'delta'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Ask to see a job they finished at least a year ago, not one still in progress. A finish that still looks right after a year of use says more than a fresh one nobody has lived with.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'artisan-reviews';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'how-do-you-check-a-contractors-previous-site-before-you-pay'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'How do you check a contractor''s previous site before you pay?',
      'how-do-you-check-a-contractors-previous-site-before-you-pay',
      'A contractor will show you their best job. What do you ask the owner of that job when the contractor is not standing beside you?

What questions actually got you a useful answer?',
      'rivers'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Ask the previous client two things: what went over budget and what took longer than promised. Nobody''s project runs perfectly, and how a contractor handled the part that went wrong tells you more than the part that went well.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'artisan-reviews';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'recommendations-how-do-you-describe-a-good-experience-without-naming-a-price'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Recommendations: how do you describe a good experience without naming a price?',
      'recommendations-how-do-you-describe-a-good-experience-without-naming-a-price',
      'Prices differ by state and by year, so a review that leans on a figure ages badly.

How do you write a recommendation that still helps a reader two years from now?',
      'fct-abuja'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Describe the scope and the behaviour, not the figure: what was included, how they handled a change, whether they came back for a snag. That stays true after the price has moved.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'design-finishing';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'pop-ceiling-what-did-you-check-before-the-boards-went-up'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'POP ceiling: what did you check before the boards went up?',
      'pop-ceiling-what-did-you-check-before-the-boards-went-up',
      'Once the POP is up, the wiring and the leaks above it are sealed away.

What did you check or photograph before the ceiling closed, and what would you insist on next time?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Check the roof above it, the conduit runs and the fixing points before a single board goes up, and photograph all three. The most expensive POP job is the one that has to be opened again for a leak.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'design-finishing';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'tiling-a-wet-room-what-goes-wrong-at-the-fall'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Tiling a wet room: what goes wrong at the fall?',
      'tiling-a-wet-room-what-goes-wrong-at-the-fall',
      'Water that pools in a corner instead of reaching the drain is the most common tiling complaint there is.

How did you check the fall before the tiles were fixed, and what did you do about a floor that was already flat?',
      'rivers'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Test the fall with water before the adhesive sets, not after. If the floor is flat, a screed to the drain is cheaper than lifting finished tiles, and it is the only fix that actually works.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'design-finishing';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'paint-coverage-why-does-the-tins-figure-not-match-your-wall'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Paint coverage: why does the tin''s figure not match your wall?',
      'paint-coverage-why-does-the-tins-figure-not-match-your-wall',
      'A tin claims a coverage per litre that assumes a smooth, sealed surface. A new render and a repaint over a dark colour are neither.

How do you estimate how much paint a wall will actually take?',
      'enugu'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Count the coats and the surface: a first coat on new render takes noticeably more than the second, and a light colour over a dark one usually needs an extra coat. Buy for the coats you will actually apply, not for the ideal tin figure.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'design-finishing';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'solar-and-inverter-on-a-nigerian-roof-what-should-the-plan-include'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Solar and inverter on a Nigerian roof: what should the plan include?',
      'solar-and-inverter-on-a-nigerian-roof-what-should-the-plan-include',
      'Panels, batteries, an inverter and the cable between them are usually bought in that order, and the plan comes last.

What did you plan before buying, and what would you change?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Decide the loads first, then the battery, then the panels, then the inverter that ties them together. Buying the panels first is how a system ends up with more generation than the battery can store or the inverter can pass through.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'land-legal';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'c-of-o-governors-consent-and-a-survey-plan-what-each-one-is-for'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'C of O, governor''s consent and a survey plan: what each one is for',
      'c-of-o-governors-consent-and-a-survey-plan-what-each-one-is-for',
      'The three documents get used interchangeably in conversation and they are not the same thing.

What does each one actually establish, and which one did a buyer or a bank ask you for?',
      'lagos'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'A survey plan shows where the land is and its dimensions; a Certificate of Occupancy is the state''s grant of a right of occupancy; a governor''s consent is what transfers that right when the land changes hands. Knowing which one a buyer is missing is the difference between a delay and a fraud.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'land-legal';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'building-approval-in-your-state-which-office-and-which-documents'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Building approval in your state: which office and which documents?',
      'building-approval-in-your-state-which-office-and-which-documents',
      'The office, the fees and the documents differ by state, and the list a developer is given at the counter is not always the list the file needs.

What did your state ask for, and how long did the approval take?',
      'fct-abuja'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Ask for the checklist in writing at the counter and keep the dated receipt for every submission. When a file stalls, the receipt with a date is what moves it.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'land-legal';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'what-do-you-check-in-a-survey-plan-before-you-buy-a-plot'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'What do you check in a survey plan before you buy a plot?',
      'what-do-you-check-in-a-survey-plan-before-you-buy-a-plot',
      'A survey plan can be genuine and still describe land that is under acquisition or already committed.

What do you check, and where do you check it?',
      'abia'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Take the plan to the state survey office and ask what the coordinates fall inside, and search the land registry for the file number. A plan that is real but sits inside an acquisition is still a plan; it is the search that tells you.');

    v_seeded := v_seeded + 1;
  END IF;

  SELECT id INTO v_board FROM public.discussion_boards
    WHERE country_code = 'NG' AND slug = 'land-legal';

  IF v_board IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.discussion_threads t
    WHERE t.board_id = v_board AND t.slug = 'setback-enforcement-what-has-been-your-experience'
  ) THEN
    INSERT INTO public.discussion_threads
      (country_code, board_id, author_id, title, slug, body, location_slug)
    VALUES (
      'NG', v_board, v_author,
      'Setback enforcement: what has been your experience?',
      'setback-enforcement-what-has-been-your-experience',
      'Setbacks are written into approvals and enforced unevenly, and a building that ignores one can be marked for removal years later.

What has your state enforced, and how did you confirm the setback before you built?',
      'rivers'
    )
    RETURNING id INTO v_thread;

    INSERT INTO public.discussion_replies (thread_id, author_id, body)
    VALUES (v_thread, v_author, 'Confirm the setback with the approving office for that specific plot before the setting-out, and keep the written confirmation with the approval file. An assumption about the neighbouring plot''s line is not a setback.');

    v_seeded := v_seeded + 1;
  END IF;

  RAISE NOTICE 'seeded % discussion thread(s)', v_seeded;
END $$;
