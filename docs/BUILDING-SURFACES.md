# Both sides of the building: one measurement, one quote

Code: `src/lib/estimation/building-surfaces.ts`
Tests: `src/lib/estimation/__tests__/building-surfaces.test.ts` (23 tests)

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
| Internal | inside face of the same envelope, plus the partition run x 2 faces, less openings |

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
`internalWallLengthM` or supplies `rooms`, in which case the run is the sum of
each room's wall length less the envelope perimeter, which is already counted as
the inside face of the external wall. If neither is available the internal face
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

## Still open

The calculators do not call this yet. The module and its bridges are the shared
calculation the estimators need; the remaining work is to replace the
single-surface input in the paint and plaster pages with the phase choice
(inside now, outside later, or both) and show the two lines with the deferred
total. Until that is done the pages still ask for one surface at a time.
