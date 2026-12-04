# The FRELUX chain

Every tool, calculator, engine and feature sits on a build stage, consumes what
earlier stages produce, and hands something to the next one. The chain is the
contract that keeps the site from developing gaps: a missing producer, a
forward dependency or an unregistered tool fails the test suite instead of
being discovered by a user halfway through a quote.

## Where the chain lives

| Concern | File |
| --- | --- |
| Stage order and artifact vocabulary | `src/lib/chain/artifacts.ts` |
| Stage dependencies, tool placement, gap detection | `src/lib/chain/registry.ts` |
| The enforced rule | `src/lib/chain/registry.test.ts` |
| Stage membership of each tool | `src/config/tool-stages.ts` |
| The catalogue itself | `src/config/construction-tools.ts` |
| Template awareness per calculator | `src/lib/templates/template-coverage.ts` |
| Ensuite pattern on room schedules | `src/lib/templates/room-schedule.ts` |

## The ten stages

1. Plan, measure and scope
2. Site and ground
3. Substructure and foundation
4. Superstructure, blockwork and slab
5. Envelope and roof
6. Services and first fix
7. Finishes and second fix
8. External works
9. Handover
10. Cost, bills and cash flow

Each stage declares the artifacts it produces and the artifacts it requires.
The rule is directional: a stage may only require an artifact produced by a
strictly earlier stage, so foundation precedes blockwork, blockwork precedes
plaster, and plaster precedes paint. `ARTIFACT_FLOW` records the finer
hand-offs inside a stage and across them.

## Adding anything new

A new tool, calculator, engine or feature is not finished until it is in the
chain. In order:

1. Add the entry to `CONSTRUCTION_TOOLS` in `src/config/construction-tools.ts`.
2. Put its slug on a stage in `src/config/tool-stages.ts`, in the position the
   work actually happens.
3. If it needs something its stage does not already require, add the artifact
   to `TOOL_OVERRIDES` in `src/lib/chain/registry.ts` rather than inventing a
   private dependency.
4. If it measures geometry, register the page in
   `src/lib/templates/template-coverage.ts` and wire it to the shared template
   loader (below). If a template genuinely makes no sense, mark it `exempt`
   with the reason.
5. Run `npx vitest run src/lib/chain src/lib/templates`. An unregistered tool,
   an artifact with no producer, a forward dependency or an unregistered
   calculator page fails there.

## Wiring a calculator to the shared templates

The shared path is already used by the tile and POP ceiling calculators:

- `src/lib/templates.ts` reads public templates.
- `src/lib/useTemplates.ts` reads the signed in user's templates.
- `src/lib/useTemplateLoader.ts` exposes the template passed in the URL.
- `src/components/templates/LoadTemplateButton.tsx` is the picker.
- `src/components/templates/SaveTemplateButton.tsx` saves the current form.

To wire a calculator: import `LoadTemplateButton` and `useTemplateLoader`, map
the template payload onto the existing form state in one function, and add the
`calculator_type` to `CalculatorType` in `src/types/database.ts` when it needs
its own template family. Mark it `wired` in `template-coverage.ts`.

## The ensuite pattern

Every building template keeps a master bedroom with its own WC. Room schedules
are validated by `ensuiteIssues` in `src/lib/templates/room-schedule.ts`: a
schedule must contain at least one WC, at least one bedroom carrying an
ensuite, and no wet room marked as an ensuite. A template that fails is a
template that cannot be published.
