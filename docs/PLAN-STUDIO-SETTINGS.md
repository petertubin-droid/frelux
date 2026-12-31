# Plan Studio settings

Admin > Plan Studio (`/admin/plan-studio`) tunes the drafting board that every
visitor draws on. The values live in `site_settings.plan_studio_settings` and the
studio itself reads them, so a save changes what visitors get, not just the
admin's own browser.

## What can be set

| Setting                                                                        | Where it lands                                             | Effect                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Board height, per size (compact / standard / tall), on a phone and on a laptop | `boardHeights.<size>.phone`, `boardHeights.<size>.desktop` | The board is drawn that many pixels tall (`src/lib/plans/board-view.ts`). Compact ≤ Standard ≤ Tall on each screen, or the save is refused. An upright phone keeps the shipped floor and screen-height cap (42/54/66 svh); a tall portrait phone caps the laptop board at 600 px. A rotated phone, full screen, landscape and the workspace view size themselves to the screen whatever the sizes say. |
| Board size a new visitor opens at                                              | `defaultBoardSize`                                         | The studio opens at that size unless the visitor already chose one on their device (that choice is kept).                                                                                                                                                                                                                                                                                              |
| Autosave drafts                                                                | `autosaveEnabled`                                          | Off, the studio writes no draft to the browser, brings no old draft back, and the toolbar says "Autosave off".                                                                                                                                                                                                                                                                                         |
| Offer the guided tour                                                          | `tutorialEnabled`                                          | Off, a first-time visitor is not invited to the tour. An explicit `?tutorial=1` link still opens it.                                                                                                                                                                                                                                                                                                   |

Custom heights are drawn as an inline style on the board, not as a class.
Tailwind only generates classes written out in the source, so a class built at
runtime from a saved number (`h-[455px]`) would never exist and the board would
get no height. A size whose saved numbers equal the shipped numbers keeps the
original class list exactly, so "Reset to shipped defaults" gives the original
board back.

Shipped defaults, which a NULL row (or any missing field) falls back to:
compact 270/380, standard 370/520, tall 480/720 px (phone/laptop), opening size
standard, autosave on, tour offered.

## How a save works

1. The page refuses a height outside the drawable range before sending anything
   (`validateBoardHeights`), naming the size and the screen.
2. `savePlanStudioSettings` reads the current row, merges the change, and writes
   the whole object back. The module normalises and clamps it again, so a stale
   form cannot write a board nobody can use.
3. "Saved for every visitor" appears only after the database returned the row.
   A refused write (RLS: only an admin may change it), a missing column and a
   missing site row each get their own message.
4. Every studio tab picks the value up on its next load, and the last value a
   device read is cached in `localStorage` so the first paint is right.

## Database

`supabase/migrations/20261227100000_plan_studio_settings.sql` adds the column,
a comment and a `CHECK` that the value is an object or NULL. It is read through
the existing `site_settings_public_read` policy and written through
`site_settings_admin_write`, so no new policy was needed.

## Tests

- `src/lib/plans/plan-studio-settings.test.ts` — normalisation, clamping, cache,
  save success and every failure path (15 tests).
- `src/lib/plans/board-view.test.ts` — the board's class list and inline style
  with and without configured heights.
- `e2e/plan-studio-settings.spec.ts` — a real browser measuring the board's
  rendered height for a custom saved value.
- `src/pages/__behavior__/AdminPlanStudio.behavior.test.tsx` — the admin page
  reading the row, saving it, refusing a bad height, RLS refusal, missing
  migration, reset (11 tests).
- `src/pages/PlanStudio.settings.test.tsx` — the studio obeying the saved row:
  heights, opening size, the visitor's own size winning, no draft when autosave
  is off and a draft when it is on, the tour offer both ways (7 tests).

## Drawing in the visitor's market (handoff, 31 Dec 2026)

A new, blank Plan Studio board starts as a local building for the visitor's
market (`src/lib/plans/market-drawing-defaults.ts`). Saved plans keep their own
market, walls and roof; only fields a drawing does not hold are filled.

| Market                    | Outer wall / partition                 | Roof                                         |
| ------------------------- | -------------------------------------- | -------------------------------------------- |
| US                        | 203 / 102 mm                           | gable 27°, 450 mm overhang, asphalt shingles |
| CA                        | engineering wall profile (140 / 90 mm) | gable 27°, 450 mm, asphalt shingles          |
| UK                        | 275 / 100 mm cavity wall               | gable 35°, 300 mm, concrete tiles            |
| DE, FR                    | their engineering wall profiles        | tiled gable                                  |
| AU, NZ                    | their engineering wall profiles        | tiled hip 22°, 450 mm                        |
| NG and unverified markets | 225 / 150 mm                           | hip 25°, 750 mm, longspan sheets             |

Done and pinned by tests:

- Market defaults and roof covering nouns (bundles / tiles / slates):
  `0c4fcb0`, `src/lib/plans/__tests__/market-drawing-defaults.test.ts`.
- Feet and inches by default for a US visit; one overhang shared by the 3D
  massing, elevations, roof plan and take-off (no fixed 600 mm): `7086f5c`.
- Shingles, concrete tiles and slate priced from their own price-book items:
  `a7108b8`.
- Browser tests per market: `e2e/plan-studio-international.spec.ts`
  (`25c0b02`), alongside `e2e/plan-studio-roof.spec.ts`.

Still open: markets without a verified engineering wall profile keep the
Nigerian defaults on purpose; add a profile there rather than a guessed figure.
