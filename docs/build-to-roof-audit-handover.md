# Build-to-Roof audit: status and handover

Owner supplied a 55 item audit of `src/lib/estimation/build-to-roof-engine.ts`
and `src/pages/BuildToRoofEstimator.tsx`. This file records what was checked by
reading and running the code, what was fixed, and what is still open, so the next
agent continues from evidence rather than from the audit text.

Verified at commit `4f02cf10` (engine 3,413 lines, screen 4,376 lines).

## Fixed in this batch

### 3. Foundation blockwork courses were always four

`FOUNDATION_COURSES` was a constant, so a 1.2 m trench with a 225 mm footing was
short by roughly 200 mm of blockwork and a shallow trench over-ordered.

Now `foundationCoursesFor(input)` derives the count from the trench: depth less
blinding and footing, plus `DPC_ABOVE_GROUND_M` (0.15 m, the half course that
normally sits above ground to the DPC), divided by one block plus one mortar
joint, rounded up with a floor of one course. The quantity line and the
assumption text both read from the helper, so they cannot disagree.

Measured: a typical 0.9 m trench with a 0.05 m blinding, a 0.225 m footing and a
9 inch block stays at 4 courses, a 1.2 m trench becomes 5, a 0.6 m trench becomes
3. Guarded by `src/lib/estimation/__tests__/foundation-courses.test.ts`, which
asserts the blockwork height covers the required height and does not exceed it by
a whole course.

Tests: 108 in the engine and chain suites, 104 with the new guard, tsc clean.

### 22. The DPC length typed was ignored

The field only switched the line on. The quantity was always
`perimeter + internal_wall_length`, so a reader who measured 42 m off a drawing
was charged for 48 m. The entered length is now the measured run, and the
derivation shows it beside the derived run so the difference is visible. A zero
still omits the line, which the existing test at `build-to-roof-engine.test.ts`
line 936 already pins.

Measured: a 10 by 8 m building with a 12 m internal run derives 48 m, and the
line now reports the 42 m entered. Guarded by
`src/lib/estimation/__tests__/dpc-length-override.test.ts` in three cases.

Tests: 126 across the engine, chain, openings, structure audit and foundation
course suites, tsc clean.

### 25. Assumption text put "m" after numbers typed in feet

A feet estimate announced "Footing thickness: 0.74m", so a 0.74 ft footing read
as three quarters of a metre. The footing, wall height, blinding and hardcore
lines now print the converted metric value, and the metric estimate is unchanged
because the conversion is the identity there.

Measured: a 0.74 ft footing prints as 0.2256 m, and a 0.9 m footing still prints
"0.225m". Guarded by `src/lib/estimation/__tests__/assumption-units.test.ts`.

Open follow-up: the foundation blockwork line reads from the normalised input,
but a feet estimate was not confirmed to print the converted trench in this
batch. Confirm it before claiming the whole assumption list is unit-correct.

Tests: 111 across the engine, chain and new unit suites, tsc clean.

## Fixed in batch 2 (branch `audit/build-to-roof-batch-2`, 2026-12-15)

**How to land it.** The code is committed as a verified patch, not yet applied,
because the pushing tool could only send whole files (the page is 200 KB). On
this branch run:

    git apply docs/patches/build-to-roof-batch-2.patch
    npx tsx --tsconfig tsconfig.app.json scripts/generate-home-samples.mjs
    npm test && npm run typecheck
    git rm docs/patches/build-to-roof-batch-2.patch && git commit -am "Apply Build-to-Roof audit batch 2"

The patch was made against main at `666038f9` and checked with `git apply
--check`. If a hunk fails because the patch text was re-typed during upload, use
`git apply --3way` or `patch -p1 --fuzz=3`, then re-run the tests. The sample
regeneration step updates `scripts/lib/home-samples.mjs`, which the home-samples
tests compare against the engine.

Verified by running vitest on the engine, chain, openings, structure audit,
foundation course, DPC, assumption units, home sample and gap engine suites:
257 tests pass, including 14 new guards in
`src/lib/estimation/__tests__/build-to-roof-audit-batch2.test.ts`. The two
home-sample tests that already failed on main (stale prerendered totals) now
pass because `scripts/lib/home-samples.mjs` was regenerated.
`plan-costing.test.ts` was not run (it needs `@supabase/supabase-js`, which the
sandbox lacked). Run the full suite and `tsc` in CI before merging.

- 1. Labour paid once. `roleLabourBreakdown()` skips the bricklayer, carpenter
  and concrete labourer day roles when their task rate is set and names them in
  the assumptions. Foreman and supervisor always count. The contractor fee has a
  new `percent` mode (`contractor_fee_percent`, default 3% of materials plus
  task labour), so it scales with the job; lump sum and daily stay available.
  The screen's labour panel explains the rule and offers the percent option.
- 2. Long span priced per running metre: `longSpanPricePerMetre()` uses the
  optional `roofing_long_span_per_m`, else the panel price ÷ 1.5 m² × 0.9 m.
  Fixed panels keep the per-piece price. The assumption text states the basis.
  Screen field for `roofing_long_span_per_m` is NOT added yet.
- 4. Blinding is the trench width (external and internal).
- 5. Backfill subtracts the blockwork below ground (external and internal).
- 6. Hardcore, sand filling, slab and DPM use `insideFloorArea()`.
- 7. Blinding, footing, internal footing, ground floor and structural concrete
  materials use `wastage.concrete`, and so do their quantity lines.
- 8. `mortarPerM2For()` is shared by walls and foundation blockwork; the
  limitations text no longer quotes 0.03 m³/m².
- 11. Rebar base quantity divides by the market stock length (the purchase
  count was already right; the displayed base quantity used 12 m).
- 13. `DEFAULT_PRICES.price_date` is the survey date `2026-10-10`.
- 26. All stages off now throws "select at least one stage".

Effect on the homepage 2-bedroom bungalow (regenerated sample): full building
₦13,359,507 → ₦12,181,578. Labour went down (double count removed) and the
roof went up (long span). The structure package went ₦4,701,583 → ₦4,151,068.

## Still open after batch 2, in priority order

1. 31-36 market wiring on the screen (market code into the engine, labour per
   market, loading state, stale lookups, Start fresh, Studio currency).
2. 9 default frame members when no schedule is given.
3. 10 rebar laps and anchorage; 12 missing roof timber parts.
4. 14-21, 23, 24, 27-30 logic gaps; 37-41 screen bugs; 42-55 usability.
5. Follow-up from batch 1: confirm the foundation blockwork assumption line in
   a feet estimate.
6. Add a screen field for `roofing_long_span_per_m`.

## Already correct at this commit, checked by reading the code

- 2 (partly). Long span sheets are counted by the 0.9 m cover width and cut to
  the slope, not by a 1.5 m2 panel. Batch 2 fixed the price basis.
- 11. Rebar purchase count divides by `resolveRebarStockLength` for the market,
  not a hardcoded 12 m. `REBAR_STANDARD_LENGTH` is only a fallback default.
- 21 (partly). Screws are counted from the measured area and the purchase
  rounding is applied once, with a comment saying why two roundings compound.

## Method notes for the next agent

- The engine test fixture expects 4 courses for the default trench, so any change
  to the course rule must keep that case at 4 or rebase the fixtures with the
  arithmetic written out.
- Run `npm install` after pulling, and typecheck with
  `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json`
  because the repo script's 3 GB cap runs out of memory in this sandbox.
- Never run two vitest instances at once.
- Keep pushing to a branch in small batches and update this file each batch.
