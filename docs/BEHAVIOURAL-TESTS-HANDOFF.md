# Calculator behavioural tests — handoff

Goal: every construction calculator/tool page has a behavioural test in
`src/pages/__behavior__/<Page>.behavior.test.tsx`: a visitor fills the form,
presses the page's Calculate button and the test checks the figures against a
hand-worked expectation (formula written in a comment), plus a blank/invalid
input case. Tests only; no app code changes unless a test exposes a bug.

Work is pushed to `main` in small batches (credit limits). Update this file in
every batch.

## Pattern
- Copy an existing file in `src/pages/__behavior__/` (Tile, SteelBeam).
- Specialty shell pages (`SpecialtyCalculatorShell`): mock `AdSlot`, `@/lib/seo`,
  `useSpecialtyPrices`, `price-book-context`; button is "Calculate materials".
- `SpecialistToolPage` pages (Lift traffic, Roof covering, Suspended slab/stair,
  Swimming pool, AC load, soakaway, pile capacity, typology) are already
  covered by `src/components/tools/specialist/__tests__/specialist-pages.test.tsx`
  and `build-to-roof-gap-pages.test.tsx`.
- Run one file: `npx vitest run src/pages/__behavior__/<file>`.

## Done
Before this effort: BoreholeWaterSystem, BuildToRoof, ConcreteTakeoff,
Earthworks, PlasterRender, Reinforcement, RoofFraming, ScreedingCalculator,
ScreedingCostEstimator, TemporaryWorks, TileCalculator, TileCostEstimator.

| Batch | Pages | Commit |
| --- | --- | --- |
| 1 | SteelBeamEstimator (5 tests) | 2de91ae3 |
| 2 | RetainingWallEstimator (4 tests); shared `specialty-shell-helpers.ts` (billQty, calculate, chooseUnit — renamed from useUnit, whose `use` prefix failed CI lint) | 4e3ccd88 |
| 3 | SoffitGutterEstimator (5 tests: metres, footprint band, feet, PVC, blank) | 09109bc0 |
| 4 | ExternalScaffoldingEstimator (5 tests: tube schedule, bamboo, netting, 1.2 m bay, blank) | e76ae8ca |
| 5 | ParapetFasciaCalculator (6 tests: blockwork, cast-in-place steel/formwork, precast panels, in-situ fascia, feet, blank) | 792d7e9e |
| 6 | SlabPropFormworkCalculator (5 tests: 35 props on a 6×4 m 1.0 m grid, columns clamps/push-pull/oil, weekly hire, feet, blank). Pages with a Save button need `vi.mock("@/components/calculators/SaveToProjectButton", () => ({ default: () => null }))` | a8447535 |
| 7 | ConduitWiringEstimator quick mode (4 tests: default house, larger house, exact 100 m coils, Start over). Sliders: `fireEvent.change` on the range input. **Bug fixed:** the shell bill table printed quantity and unit with no space ("2100 m coils" when copied/read aloud); added a space in `SpecialtyCalculatorShell.tsx`. Router and fill modes already covered by `ConduitWiringEstimator.test.tsx` / `ConduitFillCheck.test.tsx`. | 3996bce3 |
| 8 | RenovationEstimator (4 tests: wall paint area, ceiling tick, feet, blank room). **Bug fixed:** the page billed labour lines on the with-waste quantity, so a painter was paid for 83.16 m² on a 75.6 m² job (10% roller loss). Labour now bills the measured area; bought items keep their waste. | 772228a2 |
| 9 | DefsCalculator (4 tests: default 40 × 3 m facade schedule, shorter wall with 0% allowance, masonry omits board/screws/tape, zero length). Live-updating page, no Calculate button; fields by `spinbutton` order. Also: in-line wall join kept reversed-wall doors on the wrong jamb (fixed, fbf2c5f5). | f6473cb3 |
| 10 | ConfigurableFinishCalculator (3 tests: 50 m² × 2 coats ÷ 10 m²/pack + 10% waste = 11 packs, NGN 55,000; 538 ft² converts to 49.98 m² and still rounds up to 11; product without verified coverage refuses to quote). Mock `fetchConfigurableFinishProducts` from `@/lib/estimation/queries` plus a chainable `@/lib/supabase`. Wrappers (Stucco, MineralStone, VisualFinishing) still untested. | see git log |
| 11 | FoundationEstimator (7 tests: 10 m³ 1:2:4 → 64 × 50 kg bags / 5 m³ sand / 9 m³ granite, NG sandcrete blocks with no rule (92 on 10 m²), GB 25 kg bags (127) and 440×215 blocks (98), cubic-feet default, prices + per-m³ labour, no mix ratio refuses, blank fields incomplete). **Bug fixed:** the page never passed the visitor's market to the engine, so every market got 50 kg bags and the market nominal block was never used ("no blocks rule"). Mocks: `@/lib/estimation/queries` + `resolveStructuralMarketPricing`. | see git log |
| 12 | GeneratorEstimator (6 tests: 2 × 30 kVA with one ATS, two batteries, 24 kW continuous; 10% cable allowance 12.3 m → 14 m; unticking ATS/battery; priced bill 2,430,000 + 150,000 labour; blank cable incomplete; fractional units refused). Product slugs are `gen-unit-<size>`. **Label fixed:** the ATS tick-box said "one per set" but the engine (deliberately) bills one per installation; label and all 12 locale keys now say "one per installation" (the Arabic string had translated ATS as "amphetamines"). | see git log |
| 13 | WaterTowerEstimator (5 tests: needs both soil and wind first; 5,000 L on 20 ft steel = 5,334 kg dead load and 4.37 kN wind at 30 m/s; build sequence in metres; 10,000 L tank > 10.3 t; concrete columns with 50 kg NG bags). Live page, no Calculate button. **Bug fixed:** the page handed the height in feet to the build-sequence drawing as metres, so a 20 ft tower was drawn and labelled "20 m" with 7 bracing tiers; the engine uses 6.1 m and 2 tiers. | see git log |
| 14 | WaterproofingEstimator (6 tests: DPC 40 m +10% = 44, DPM 55.5 → 56, tape 18 × 1.05 → 19, terrace 30 m² × 2 layers ÷ 8.5 → 8 rolls; coating (10 + 20) × 2 ÷ 4 = 15 bags; door added after typing deducts 2.04 m² → 9 bags; switching units after typing; ft/ft² default; no coverage rate refuses). Also mock `fetchMarketRoleMappings`. **Bug fixed:** the page's input memo left out the unit converters and wall openings, so switching to m² after typing (100 m² billed as 10) or adding a door after typing the wall area was silently ignored until another field changed. | see git log |
| 15 | DeckingTakeoff (6 tests: default 5 × 4 m deck → 27 rows × 2 = 54 +10% = 60 boards, 14 joists / 56 m, 891 screws; 3.6 m deck on 3.6 m boards with no butt joints; 10 mm gap → 26 rows; derivation shown; blank width and negative waste refused). Live page, no Calculate button. Fields that carry a `FieldHelper` include its summary in their label, so look them up with `getByLabelText(/^Label/)`. Metric only (no feet mode) — noted for later, not changed. | see git log |
| 16 | LabourEstimator (7 tests: 100 m² blockwork at 10 m²/wd − 20% = 8 → 12.5 worker-days ÷ crew 3 → 5 days; '1 day' singular; exact 64 m² ÷ 8 ÷ 2 = 4 days not 5; crew 2.5 and quantity 0 refused; efficiency rule 120% falls back to 15% with a warning → 12 days; rate-load failure). **Bug fixed:** when the rates failed to load, the page also said "No labour rates configured yet … FRELUX never publishes guessed figures", which is untrue; it now says the rates could not be loaded (new string in all 12 locales). | see git log |
| 17 | MarginCalculator (6 tests: components 500k + 100k + 200 h × 1,500 + 50k × 4 wk = 1.1M, 25% markup → 1,375,000 + 7.5% VAT = 1,478,125, 20% margin equivalent; 30% margin on price 700k → 1,000,000 + VAT = 1,075,000, 42.86% markup equivalent; US visitor with a USD rate configured; blank component disables Calculate, 0 allowed; negative refused; preset-load failure). **Bugs fixed:** (1) results were formatted with `formatCurrency()`, which treats every figure as naira: a visitor whose display currency was USD typed dollars into "Base cost ($)" and saw ₦ results, or, with a USD rate configured, saw their dollars converted again ($10,000 → about $9). Results now use the display symbol with no conversion. (2) Same 'no presets configured' claim on load failure as batch 16; new string in all 12 locales. Reset FX state with `setDisplayCurrencyState("NGN", { enabled: false, rates: {} })` after currency tests. | see git log |
| 18 | UsFramingTakeoff (6 tests: 12 × 8 ft partition both faces at 24 in + 3 extra → 10 studs, 36 lf plates, 192 sqft × 1.1 / 32 = 7 sheets, 224 screws; 0% waste → 5 sheets in both panels; 1,000 sqft roof no ridge → 11 squares / 33 bundles / 3 rolls / 3,520 nails; zero wall and negative ridge refused, Export disabled; ZIP 123 refused, 10001 → $65 national baseline; Start over). Live page, no Calculate button; fields via `getByText(label, { selector: "label > span" })`. **Bug fixed:** the "Drywall for the same wall face" panel ignored the visitor's waste and always added 10%, so at 0% waste it said 6 sheets beside the wall panel's 5. | see git log |
| 19 | GlobalSiteSafetyEstimator (6 tests: 400 / 50 ft = 8 signs, 410 → 9; metres 100 / 15 → 7; crew 13 + 2 reserve = 15 hats/vests, 13 boots, 20 at height capped at 13, ceil(13 / 6) = 3 kits, fall tick off → 0; excavation 25.5 m × 2 lines = 51 m tape, 3 signs, hot work 3 extinguishers; blank/negative → 0; Start over). Live page. **Bugs fixed:** (1) the number fields' labels were not tied to their boxes (no `htmlFor`/`id`), so screen readers read unnamed fields; (2) Start over set the perimeter to 120 and sign spacing to 15 (metre-style figures in the default feet fields) instead of the opening 400 / 50, and it left the excavation perimeter as typed; it now restores the opening figures. Excavation perimeter stays in metres whatever the unit toggle says — noted, not changed. | see git log |
| 20 | IncreteFlooringEstimator (6 tests: 5 × 4 m, 100 mm → 20.00 m², 2.000 m³; 9 m² coverage, 2 coats, 10% waste → 44.00 m² / 5 packages × 120 = 600, labour 20 × 15 = 300, total 900; 20 × 10 ft, 4 in → 18.58 m², 1.888 m³; unpriced layer counts 2 packages but total says "Incomplete inputs" and names the gaps; second sealer layer adds 80 → 680, Remove → 600; 0 coats refused; Start over). Live page; the guide adds its own table, so tests pick the estimate table by its "Packages" header. Totals print without decimals (₦900). **Bugs fixed:** (1) Start over cleared the figures but left feet / inches selected, so the next floor was silently read in imperial; it now returns to m and mm; (2) warnings for an unnamed product layer began with a bare ": enter a local price…"; they now say "Product 1: …" (engine, `increte-engine.ts`). | see git log |
| 21 | ConduitWiringEstimator Manhattan router + stale bill (8 tests: seeded room at 3 m ceiling → 15 m + 13.2 m = 28.2 × 1.1 = 31.02 m, 11 pipes, 1 coil each; 10 ft ceiling → 13.584 m drops, 31.44 m; remove Ring Socket 2 → 18.3 × 1.1 = 20.13 m, 7 pipes; two quick Adds stay separate; under 2 points → 0; Sync → 2 lights / 2 sockets with old bill gone; slider move drops the bill; Start over → feet). Batch 7 covered quick mode only; the router had no interaction tests. **Bugs fixed:** (1) the bill stayed on screen after the visitor moved a slider or synced the router, so a 12-light bill sat under 2-light figures — the bill now shows only while inputs match the ones it was worked out from; (2) points added in the same millisecond got one `Date.now()` id, so removing one removed both — ids are now UUIDs; (3) the bin icon that removes a point had no accessible name — now "Remove <label>"; (4) Start over left the router in metres — now feet. Noted, not changed: the router orders lighting and socket wire for the whole route length whenever both types are present, and point coordinates stay in metres in feet mode. | see git log |
| 22 | EifsWallEstimator (7 tests: default 40 × 3 m wall → gross 120, openings 9.3, reveals 2.78, net 113.48 m², ×1.06 → 168 boards / 28 bundles, corner bead 39.8 m → 14 pcs; 50 × 4 m at 10% → 193.48 m², 296 boards, 15 pcs; imperial 100 × 10 ft → 92.9 m² gross; custom 90 mm board → 42 bundles of 4 and "1200mm x 600mm x 90mm"; removing both openings → net 120; blank height → validation error; Reset Defaults). **Bugs fixed:** (1) Reset Defaults left the custom board thickness in place, so the reset page still took off 90 mm boards; (2) the board-size line, the copied BOQ header and the wall diagram showed the bracket thickness (50 mm) while the takeoff used the custom thickness — they now show the thickness actually used; (3) none of the number fields or the armor-mesh switch were tied to their labels, so screen readers announced them unnamed — now `useId` + `htmlFor`. Follow-up (batch 22b): the starter track now loses the width of each door at grade (rows typed `entrance_door`/`internal_door`, or untyped rows labelled "door") and nothing for windows — a window-only 40 m wall now orders 14 pieces, not 13; an opening count of 0 now stays 0 in the engine and in the EIFS openings editor (`OpeningsEditor` `minCount={0}`; every other page keeps the 1 minimum). Regression tests: `src/lib/estimation/__tests__/eifs-base-track-and-zero-count.regression.test.ts` plus 2 behavioural tests. | see git log |
| 23 | TyroleneEstimator (6 tests: 10 standard partitions × 2.5 of the 4-partition ratio → cement 2.5 → 3 bags (₦39,000 at the NG book price of ₦13,000), sand 15, bond 7.5 → 8 kg, seal 3 kg, anti-fungal 1.25 → 2 kg; + button; actual 3 × 2.4 × 2.4 m ÷ 2.88 m² standard = 6 equivalent → 1.5 → 2 bags; 3 × 8 × 8 ft → 6.1937 equivalent, 1.5484 bags; related tools listed once; 0 partitions refused). Mocks `@/lib/estimation/queries` (products, materials, prices, calc rules), chainable `@/lib/supabase`, `resolveCityAwarePriceByRole`. **Bug fixed:** the Related calculators section showed the same tool twice on 8 pages (Tyrolene, Finish, Painting, Colors, Templates, POP ceiling cost, Screeding cost, Tile cost); `RelatedTools` now keeps one link per path, Tyrolene's list tidied; test `src/components/seo/__tests__/RelatedTools.dedupe.test.tsx`. | see git log |
| 24 | TallBuildingCalculator (6 tests, results update as the visitor types: worked example 5 + 39 × 3.6 = 145.4 m, 42 × 32 × 40 = 53,760 m² (1,344 m² per floor), H/B 145.4 / 32 = 4.54; 20 floors × 3.2 m on 4.5 m ground → 65.3 m, 26,880 m², H/B 2.04; 18 m plan width → H/B 8.08 raises the critical slenderness check; 2 floors worked as 3 (12.2 m) with the 'Adjusted fields: number of storeys' alert; Reset restores 40 floors). Uses the existing smoke test's auth/credits/Supabase mocks. **Bug fixed:** none of the 22 labels was linked to its field, so screen readers read the number boxes and pickers without names; each Label now has `htmlFor` and its Input/SelectTrigger a matching `tall-*` id. | see git log |
| 25 | Price book: material prices (owner directive 2026-12-17: all material prices come from the price book; NG cement ₦13,000 per 50 kg bag). Build-to-Roof NG now reads every material price from the NG book (`src/lib/estimation/build-to-roof-price-book.ts`, slug map kept in step with `price-scanner.ts` by test) instead of the legacy `material_prices` name match; materials the book lacks are named on the Prices step; reset keeps book prices. Migration `20261217170000_ng_cement_owner_price_13000.sql` (+ rollback) adds ₦13,000 for `cement-per-bag` and `cement`, retires older active NG cement rows, and seeds NG reference rows for `roofing-sheet-per-m2` and `ng-block-6in`. **Not yet applied to the live database** (needs `scripts/apply_pending_migrations.py` with `SUPABASE_ACCESS_TOKEN`). Tests: `src/lib/estimation/__tests__/build-to-roof-price-book.test.ts` (6), `src/pages/BuildToRoofEstimator.price-book.test.tsx` (2); Tyrolene fixture moved to ₦13,000. Next: audit other calculators for hard-coded NG material prices. | see git log |

## Priority: calculator pages whose current tests never interact (0 clicks/changes)
FinishEstimator,
IcfWallEstimator,
PopCeilingCalculator. Then 1–2 interactions: CostEstimator,
FoundationCalculator, ImageEstimator, BlueprintTakeoff, GermanFloorCalculator,
SoffitGutterEstimator, SteelFramingCalculator, TimberFrameEstimator.

## Full to-do list (pages without a __behavior__ file)
All SpecialtyCalculatorShell pages now have a behaviour file. FlooringEstimator (706) loads its own prices via `@/lib/estimation/queries` (mock that, not useSpecialtyPrices).
SmartCalculator,
ConversationalEstimator,
TimberFrameEstimator, FlooringEstimator,
GermanFloorCalculator, SolarPvEstimator,
JoineryMetalworkEstimator, PlumbingEstimator,
DoorsWindowsEstimator, FinishEstimator,
FenceBlockCalculator, ConfigurableFinishCalculator wrappers (Stucco,
MineralStone, VisualFinishing), WindowBlindsEstimator,
PopCeilingCostEstimator, ElectricalEstimator, TvConsoleCalculator,
PopCeilingCalculator, WallFinishEstimator, FoundationCalculator,
EifsWallEstimator, SteelFramingCalculator, BlueprintTakeoff,
TallBuildingCalculator, IcfWallEstimator, WallpaperCalculator,
ImageEstimator, CostEstimator, StandaloneTakeoffPage,
PaintingEstimator, StructuralCalculator, PaintCalculator.

## Verification (batches 5–8)
- `npx vitest run src/pages/__behavior__/ src/components/calculators/` → 39 files, 480 tests passed after batch 7; shell-page tests 9 files/27 tests passed.
- `NODE_OPTIONS=--max-old-space-size=7000 npx tsc -p tsconfig.app.json --noEmit` passes (default heap runs out of memory).
- Pushing: GitHub CLI credentials are absent in the agent sandbox; batches go through the GitHub API (blob → tree → commit → ref).

## Known
- Other pages that format visitor-typed money with `formatCurrency()` may share the batch-17 currency bug; check each one when it is tested.
- Full suite last run (pre-merge Build-to-Roof branch): 5 failures in 4 files,
  names not recorded; earlier known unrelated failures were ColorPreview,
  ImageEstimator and QR verification.
