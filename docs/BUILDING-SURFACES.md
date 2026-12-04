# Both sides of the building: one measurement, one quote

Code: `src/lib/estimation/building-surfaces.ts`
Tests: `src/lib/estimation/__tests__/building-surfaces.test.ts` (31 tests),
`src/pages/PlasterRenderCalculator.surfaces.test.tsx` (the page, end to end)
UI: `src/components/estimators/BuildingSurfacesPanel.tsx`, on `/plaster-render-calculator`

## The gap this closes

A builder plastering or painting a house prices the inside and the outside in the
same conversation. Often one is done now and the other when money allows. FRELUX
asked every estimator for a single surface, so the same building was measured
twice in two places and the two jobs were quoted as if they were unrelated.

`calculateBuildingSurfaces` measures the building once and returns both faces.

## How each face is measured

| Face     | Area                                                                              |
| -------- | --------------------------------------------------------------------------------- |
| External | envelope perimeter x storey height x storeys, less windows and entrance doors     |
| Internal | inside face of the envelope (inner perimeter when the wall thickness is given), plus the partition run x 2 faces, less openings |

Length and width are outside dimensions. With `wallThicknessM` the inside face
is taken on the inner perimeter, 2(L - 2t) + 2(W - 2t); without it the outside
perimeter is used and a note says it overstates the face by 8t per storey.

Openings come from the shared model in `openings.ts`, so the deduction policy is
the same one every other finishing engine uses: 0.5 m2 or less is not deducted,
0.5 to 3 m2 is deducted at 85 percent to allow for the reveal, and anything
larger is deducted in full with the reveal added back.

Which face an opening belongs to is decided by its category, not by the caller:

- a window or an entrance door sits in the external wall and is deducted from
  both of its faces, because the void is there on both
- an internal door is deducted once per partition face priced, because each room
  is being paid for

## Nothing is guessed

The internal face needs a partition run. The caller either supplies
`internalWallLengthM` (per storey, each wall once) or supplies the `rooms` of
one typical storey. Room perimeters add up to the envelope once and every
partition twice, because a partition bounds a room on each side, so the run is
(sum of room perimeters - envelope perimeter) / 2. If neither is available the internal face
is `null` with a reason in `notes`, and the external face is still measured so a
render-only quote can still be made. No rule of thumb is applied.

## Now and later

`quoteBuildingSurfaces` takes rates per face and a phase:

- `both` prices both faces now
- `internal_only` prices the inside now and reports the outside as `laterTotal`
- `external_only` the reverse

The same building measured twice with different phases adds up to the same
`combinedTotal`, which is the property that makes a deferred job safe to quote.

## The engines read the same numbers

- `paintSidesFromSurfaces` gives litres and whole packs per face and for both
  together, through the paint engine's `calculateTheoreticalLitres` and the
  painting engine's `litresToBuckets`
- `plasterSidesFromSurfaces` gives a plaster result per face, with gypsum inside
  and render outside, each priced by its own system rather than forced through one

## From a template

`surfacesFromPreset` and `quotePresetSurfaces` read the envelope, storey height,
storeys and partition run from a building template, so a template can be quoted
inside and out in one call. A block of flats is handled as what it is: the
footprint is one floor of flats, the floor area is every flat, and the partition
run is multiplied by the flats sharing a floor.

## Currency, packs and beads

- The quote is labelled in the currency the caller gives, else the market's own
  currency from the market configuration. There is no fixed fallback; an
  unknown market is labelled `UNSPECIFIED` with a note.
- Paint packs differ by market (20 L buckets, 5 L tins, US gallons), so no pack
  size is assumed: without `packSizeLitres`, litres are given and packs are not.
- The plaster bridge passes the four external corners (full building height)
  and each face's opening head-and-jamb run, so beads are counted. Values the
  caller measured win.

## On the site

The plaster and render calculator has a "Whole building: inside and outside"
panel. It takes outside dimensions, storey height, storeys, optional wall
thickness, internal walls per storey, windows, entrance doors and internal
doors, in the visitor's length unit, and rates per the visitor's area unit in
the market currency. It shows each face's net area, basis and bags of plaster
(gypsum inside, render outside), and the now, later and combined totals.

## Still open

The paint pages still ask for one surface at a time; `paintSidesFromSurfaces`
is ready for them.
