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
| 1 | SteelBeamEstimator (5 tests) | this commit |

## To do (54 pages, smallest first is cheapest)
SoffitGutterEstimator, DeckingTakeoff, ExternalScaffoldingEstimator,
LabourEstimator, RetainingWallEstimator, SmartCalculator,
ConversationalEstimator, ParapetFasciaCalculator, MarginCalculator,
DefsCalculator, TimberFrameEstimator, UsFramingTakeoff, FlooringEstimator,
GermanFloorCalculator, GlobalSiteSafetyEstimator, GeneratorEstimator,
ConduitWiringEstimator, IncreteFlooringEstimator, SolarPvEstimator,
SlabPropFormworkCalculator, WaterproofingEstimator, WaterTowerEstimator,
FoundationEstimator, JoineryMetalworkEstimator, PlumbingEstimator,
RenovationEstimator, DoorsWindowsEstimator, FinishEstimator,
FenceBlockCalculator, ConfigurableFinishCalculator (also Stucco,
MineralStone, VisualFinishing wrappers), WindowBlindsEstimator,
PopCeilingCostEstimator, ElectricalEstimator, TvConsoleCalculator,
PopCeilingCalculator, WallFinishEstimator, FoundationCalculator,
EifsWallEstimator, SteelFramingCalculator, BlueprintTakeoff,
TallBuildingCalculator, IcfWallEstimator, WallpaperCalculator,
ImageEstimator, CostEstimator, StandaloneTakeoffPage, TyroleneEstimator,
PaintingEstimator, StructuralCalculator, PaintCalculator.

## Known
- Full suite last run (pre-merge Build-to-Roof branch): 5 failures in 4 files,
  names not recorded; earlier known unrelated failures were ColorPreview,
  ImageEstimator and QR verification.
