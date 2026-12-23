# Agent rules for the FRELUX repository

These are binding for any agent or developer working in this repo.

## The chain rule

Every tool, calculator, engine and feature must link into the build chain by
level and building order. There are no exceptions and no "temporary" gaps.

Before a new tool, calculator, engine or feature is considered finished:

1. It is registered in `CONSTRUCTION_TOOLS` (`src/config/construction-tools.ts`).
2. Its slug is placed on a stage in `src/config/tool-stages.ts`, in the order
   the work actually happens on site.
3. Any dependency its stage does not already declare is added to
   `TOOL_OVERRIDES` in `src/lib/chain/registry.ts`.
4. If it measures geometry, its page is registered in
   `src/lib/templates/template-coverage.ts` as `wired` (using the shared
   template loader) or `exempt` with a written reason.
5. `npx vitest run src/lib/chain src/lib/templates` passes.

`src/lib/chain/registry.test.ts` fails on an unregistered tool, an artifact
with no producer, a stage that depends on its own future, and an artifact
nothing consumes. `src/lib/templates/template-coverage.test.ts` fails on a
calculator page that is not registered. Fix the chain, never the assertion.

## Templates

Calculators read templates through the shared path (`src/lib/templates.ts`,
`useTemplates`, `useTemplateLoader`, `LoadTemplateButton`,
`SaveTemplateButton`). A calculator with a private dimension form is a
regression and must be migrated.

Building templates keep the ensuite pattern: a master bedroom with its own WC,
validated by `ensuiteIssues` in `src/lib/templates/room-schedule.ts`.

## Scope boundaries

- AI, payment and KYC edge functions stay on Supabase. Only the remaining
  non-AI, non-payment functions migrate to the Cloudflare Worker, in
  reversible waves with both platforms live.
- Never paste secrets in chat. Use the secure form.
- Never wait for CI after pushing. Push and move on.
- No unintended em dashes in user facing content.

Full detail: `docs/CHAIN.md`.

## Behavioural tests

- When adding or running behavioural tests, fix the real bugs and errors
  discovered along the way rather than documenting them and moving on or
  weakening assertions to match broken behaviour.
- Keep existing unit and behavioural tests green (and verify strict TypeScript
  plus ESLint) before pushing.
