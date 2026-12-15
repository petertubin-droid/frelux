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

## Already correct at this commit, checked by reading the code

- 2 (partly). Long span sheets are counted by the 0.9 m cover width and cut to
  the slope, not by a 1.5 m2 panel, and the price is charged per piece. What
  remains open is the price basis, not the count: see below.
- 11. Rebar divides by `resolveRebarStockLength` for the market, not a hardcoded
  12 m. `REBAR_STANDARD_LENGTH` is only a fallback default parameter.
- 21 (partly). Screws are counted from the measured area and the purchase
  rounding is applied once, with a comment saying why two roundings compound.

## Open, in the owner's priority order

1. Labour is counted twice. Each stage charges `*_per_block` and `*_per_m3`
   labour, and the total at engine line 3123 also adds bricklayer, foreman and
   supervisor day rates plus a contractor fee. Decide one method. Owner delegates
   the design choice, so the recommendation is: keep per-quantity labour, replace
   the day roles with a supervision percentage of labour, and scale the contractor
   fee with contract value. Expect large fixture rebases in
   `build-to-roof-engine.test.ts`.
2. Long span price basis. `prices.roofing_sheet_per_piece` is described in the
   page defaults as a 1.5 m2 panel price, while a long span piece covers 0.9 m by
   the slope length. Price per m2 derived from the entered piece price over 1.5 m2,
   or add a per linear metre price, and disclose which basis is used. Confirm the
   default price book entry before changing, because a per piece long span price
   would make the scaling an overcharge.
4. Blinding is `foundation_width + 2 x BLINDING_PROJECTION_M` (line 1152) while
   excavation uses `foundation_width` (line 1122).
5. Backfill ignores the below-ground blockwork and the concrete in the cores.
6. Hardcore, sand fill, slab and DPM use the outside footprint.
7. Concrete wastage changes a display line only.
8. Foundation mortar is a flat 0.03 m3/m2 while walls use the joint formula.
9. No structural schedule means no columns, lintels or ring beam.
10. No laps or anchorage in the rebar.
12. Roof timber is rafters and purlins only.
13. `price_date` is set when the file loads, so prices never read as stale.
14 to 30. Logic gaps as listed by the owner, none of them yet touched.
31 to 41. Screen defects: the selected market is not passed into the
   calculation, so a foreign market is priced with Nigerian defaults.
42 to 55. Screen usability and accessibility items.

## Method notes for the next agent

- The engine test fixture expects 4 courses for the default trench, so any change
  to the course rule must keep that case at 4 or rebase the fixtures with the
  arithmetic written out.
- Run `npm install` after pulling, and typecheck with
  `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json`
  because the repo script's 3 GB cap runs out of memory in this sandbox.
- Never run two vitest instances at once.
