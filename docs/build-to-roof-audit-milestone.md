# Build-to-Roof audit milestone (55-point review)

Last updated after batch 4. Continue from here; do not redo items marked done.

## Done, with tests

- Engine items #1–#13, #26 and market items #31–#39 were already fixed before this run.
  Guards: `src/lib/estimation/__tests__/build-to-roof-audit-fixes.test.ts`, `build-to-roof-audit-batch2.test.ts`.
- Batch 1 (`b456176b`): phase-local errors, Country Standard/Custom rates restore the loaded book,
  whitespace project names refused, legacy 11-step setup removed, market rebar stock-length label,
  stable row ids (`src/lib/ux/row-ids.ts`), phase/assembly accessibility, wrapping phase nav,
  reduced-motion clears animation delays. Tests: `BuildToRoofEstimator.audit-ui.test.tsx`, `row-ids.test.ts`.
- Batch 2 (`e84f69c9`): #18 optional frame mix (`frameMix`, validation, assumption text) plus
  editable blinding mix; #52 one print/export action; #53 ads grouped under a "not part of your
  estimate" label after the report; #49 dark-mode variants on fixed light notices.
  Tests: `build-to-roof-audit-batch3.test.ts`, screen tests in `audit-ui`.
- Batch 3: #46 block-size tip shows the market's own verified masonry sizes (or says none are
  verified) instead of Nigerian inches; #45 an emptied number box says which value the estimate
  still uses and restores it on blur. Tests: `local-price.test.tsx`, `audit-ui`.

- Batch 4: #44 long phases get an "On this step" bar listing the section cards actually shown,
  jumping to and focusing the chosen one (`PhaseSectionNav`); price-field comments no longer
  say ₦ for every market. Tests: `audit-ui` section-nav test.

## Checked and left as is

- Flat roof is priced as timber joists with sheeting; the engine states it is not a concrete
  slab roof and asks for separate pricing. Honest caveat, not a bug.
- Phase tabs allow direct jumps while a blank name only blocks Next; the engine falls back to
  "Untitled Project". Deliberate, revisit only if gating is wanted.

## Open

- #55 `BuildToRoofEstimator.tsx` (~4.6K lines) is monolithic and re-renders on every input.
  Needs a staged split (phase components, memoised result view) with the existing screen tests
  as the safety net. Not started.

## Rules for whoever continues

No local website build (GitHub Actions builds). Push in small batches. Run
`npx vitest run src/pages/BuildToRoofEstimator src/lib/estimation/__tests__/build-to-roof*`
and the app typecheck before each push.
