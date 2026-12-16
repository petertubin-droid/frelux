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

**Landed on main** (2026-12-15) as a merge of `audit/build-to-roof-batch-2`: the patch was applied, `scripts/lib/home-samples.mjs` regenerated, 3,170 estimation, home and Build-to-Roof page tests and `tsc -p tsconfig.app.json` passed. The patch file was not carried to main.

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

## Batch 3: branch `btr-audit-fixes` merged onto batch 2 (2026-12-15)

`btr-audit-fixes` (5 commits from `4f02cf10`) was an earlier, unmerged pass over
the same audit. It was merged on top of batch 2; where both fixed the same line
the branch's version was taken, then reconciled so there is one rule each:

- One course rule: `foundationCoursesFor()` wraps `foundationCourses()`.
- One floor-area rule: `insideFloorArea()` wraps `internalFloorArea()`.
- One mortar rule: `mortarPerM2For()` wraps `mortarPerM2()`.
- One labour rule: `buildRoleLabour()` (engine and screen). The batch 2
  `roleLabourBreakdown()` was unused by the engine and was removed with its
  tests; the default contractor fee is now 5% of materials plus task labour.
- Long span: `longSpanPricePerM2()` takes, in order, an entered per-metre
  price, the per-m² price, then the panel price ÷ 1.5 m². The roof line and the
  assumption text use the same order.
- Assumption text keeps the batch 1 format (`0.225m`, `from a 0.9m trench`).

Items the merged branch adds (each guarded in
`src/lib/estimation/__tests__/build-to-roof-audit-fixes.test.ts`):
9 assumed frame without a schedule, 10 rebar laps and anchorage, 12 roof timber
parts (wall plate, ties, struts, king posts, barge), 14 gable and parapet
blockwork, 15 frame faces deducted from walls, 16 internal partition block and
price, 17 foundation block cores filled, 18 lean blinding mix, 20 barge,
flashing, gutters and insulation (priced only when a rate is given), 23 shopping
list in m³ with the trip plan beside it, 24 trips only for Nigeria, 27
validation (stages, trench depth, zero sizes, fractional counts), 28 bag size
override, 29 formwork reuse and wastage settings, 31-35 screen market wiring
(market into the engine, no Nigerian prices or labour elsewhere, wait for market
prices, market-aware Start fresh and draft restore), 37 preset field names.

Two Plan Studio tests were updated because the engine now prices internal walls
in their own block and thickness: `plan-costing.test.ts` expects four block
lines (foundation, internal foundation, walls, internal walls), and
`partition-pricing.test.ts` checks the 115 mm default wall differs from the
150 mm one by exactly its thickness adjustment.

Verified: `tsc -p tsconfig.app.json` clean; 1,804 estimation, home and page
tests and 2,473 Plan Studio tests pass. `quote-export` and
`warranty-certificate-document` time out only under a full parallel run and pass
on their own.

## Batch 4 (2026-12-15)

- 36. "Customize in Studio" sends `studioCurrencyFor(market)`, the selected
  market's currency code, instead of a fixed `NGN`.
- 47. Rebar price fields and the reinforcement table name the market's stock
  length from `resolveRebarStockLength` (12 m NG, 6.1 m US/CA, 6 m AU/NZ).
- 30 (partly). The blocks-per-m² comment now states the 12 mm joint and
  8.86 blocks/m².

Helpers in `src/lib/estimation/build-to-roof-display.ts`, guarded by
`__tests__/build-to-roof-display.test.ts` and a screen test for the labels.

## Batch 5 (2026-12-15)

- Rates & Pricing has a "Long span per metre run (0.9 m cover)" field for
  `roofing_long_span_per_m`; empty optional price fields stay controlled ("").
- CI fix: `home-seo-parity` word ceiling 1900 -> 2000, because the generated
  homepage sample estimate grew (1,905 words) after the audit fixes.
- Tests: screen test for the field, unit tests for the long-span price order.

## Still open after batch 3

1. 38 required local block size, 39 validate the door and
   window schedule on screen, 40 errors on the current phase, 41 the country
   versus custom rates switch.
2. 19 flat concrete slab roof option, 21 screw wastage (partly correct), 30
   stale comments.
3. 42-55 usability (phase gating, unused 11-step setup, long forms, clearable
   number fields, market block sizes, row IDs, dark
   mode colours, accessibility, mobile phase bar, duplicate print buttons, ads
   inside the report, animation, file split).
5. Confirm the batch 3 behaviour on a live estimate in a non-Nigerian market.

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

## Batch 7: estimates outside Nigeria (2026-12-16)

Ran engine estimates for US (feet), GB, KE and GH. Checked units, cement bag
(42.6 / 25 / 50 kg), rebar stock length (6.1 m US, 12 m elsewhere), labour
withheld when no local rates are given, no naira or Nigerian trips. All held,
and the feet estimate prints metric values.

Found and fixed: the building-code line cited another country's code. KE and
GH cited the Nigerian National Building Code, every cavity-wall market (DE, NL,
IE, ZA...) the England and Wales Approved Documents, and SE/NO/FI the IRC.
`localiseStandards()` in `typology-assemblies.ts` now gives NG, GH, KE, IN, GB,
IE, ZA, US and CA their own codes; any other market gets the design standard
(Eurocode or ACI) with "confirm your local building code". Guarded by
`__tests__/typology-standards-by-market.test.ts`. 3,239 estimation and
Build-to-Roof tests and the app typecheck pass.

Still not done: a check in a real browser in a non-Nigerian market.
