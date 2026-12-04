# Engine Studio adapter work: handover

Written 22 November 2026 for whoever picks this up next. Everything here is on
`main` at the commit that added this file.

## What the job is

Engine Studio (`/admin/engine-studio`) runs an estimation engine only when that
engine has an adapter registered in `src/lib/ai-foundation/`. The repository has
110 engine modules. Before this work the console listed 10, because only
`engines-registry.ts` was active in the running app. It now lists 46.

An adapter is a small wrapper that imports the engine module, supplies the same
defaults the calculator page ships, calls the engine's own function, and maps
its output to `EngineQuantityLine[]`. The point is that a number produced in the
console is the number the site produces. An adapter that drifts from its
calculator is worse than no adapter.

## Three rules that cost real time to learn

1. **Ids are exclusive.** `registerEngine` throws `DuplicateEngineIdError` when a
   different engine claims a taken id. This already happened twice:
   `foundation` belongs to `engines-structural.ts`, so the below-DPC takeoff is
   `foundation_below_dpc`; `reinforcement` also belongs to
   `engines-structural.ts`, so that adapter was dropped rather than renamed.
   Before writing an adapter, grep for the id:
   `grep -rn 'id: "your_id"' src/lib/ai-foundation/`.
2. **Every registered engine needs two rows.** The pre-commit suite fails
   without a `src/config/engine-surfaces.ts` row and a
   `src/lib/ai-foundation/engine-canonical.ts` row. A no-UI engine gets
   `status: "none"` and `route: null`. An honest unresolved mapping gets
   `canonicalId: null`, an entry in `UNRESOLVED_ENGINE_IDS`, and a note
   explaining why no id fits. Never claim a mapping you cannot defend.
3. **A page may reach an engine through its barrel.** The surface test accepts
   `@/lib/wallfinishing` as evidence for `@/lib/wallfinishing/quantity-engine`,
   because that is how the wall finishing estimator imports it. Name the module
   that holds the arithmetic, not the barrel, in `evidence.module`.
4. **Compare by label, not by index, and expect rounding.** The steel engine
   rounds printed lines, so an index comparison failed on 0.1 against 0.0996
   while the arithmetic agreed. Every parity test in
   `src/lib/ai-foundation/__tests__/` matches lines by label with a 2 decimal
   tolerance.

## How to add one adapter

1. Read the engine module's input interface and its calculate function. Note
   which arguments it needs beyond the input (rules, prices).
2. If it needs rules, import the module's own `DEFAULT_*_RULES`. If it needs
   prices, pass `{}` and say why in a comment: quantities are the job, and a
   price without a rate is invented.
3. Add the `registerEngine({...})` block in `engines-registry.ts`, before
   `listEngines`. Copy an existing block: defaults, `as never` cast, result
   mapping, `ok`/`error` handling.
4. Add the surface row and the canonical row.
5. Add a parity test that calls the adapter through `executeEngine` and the
   engine directly, then compares.
6. Run `npx tsc --noEmit -p tsconfig.app.json` and
   `npx vitest run src/lib/ai-foundation src/config`.
7. Commit. The pre-commit hook runs the related tests, the pre-push hook runs
   the fast gate, and CI runs the full suite plus a build.

## State of the eight batches

`docs/engine-adapter-batches.md` holds the per-module table. Summary:

| Batch | Family                         | State                                                                                                                                                                                                    |
| ----- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Concrete and substructure      | closed: `concrete_takeoff`, `icf_wall`, `concrete_volume` done. `reinforcement` declined (id taken), `increte` declined (needs a product catalogue)                                                      |
| 2     | Masonry and blockwork          | closed: `masonry` done. `createFenceDimension` deferred to batch 7 (it returns a dimension record)                                                                                                       |
| 3     | Roofing and envelope           | closed: `waterproofing`, `soffit_gutter` done. Roof geometry and roof material spec declined (geometry and spec records, not quantities)                                                                 |
| 4     | Structural and temporary works | closed: retaining_wall, temporary_works done. Tall building and mathematical elevation declined (design checks, not quantities)                                                                          |
| 5     | Finishing trades               | closed 23 November 2026: drywall, insulation, flooring, plaster_render, paint, exterior_finish, wall_areas done. mineral_stone and the wall-finishing cost engine declined (catalogue and price records) |
| 6     | Building services              | closed 23 November 2026: drainage, septic_sizing, plumbing_drainage, nec_cable done. Six declined (rule parsers, lookups, sequences); solar_pv and heat_comfort left open with reasons                   |
| 7     | Siteworks and external         | closed 23 November 2026: paving, demolition, site_safety done. circular-reuse declined (needs a factor table and rules); fence dimension declined (dimension record)                                     |
| 8     | Commercial, cost and carbon    | closed 23 November 2026: all ten declined. Each needs a database table (calc rules, carbon factors, labour rates, price book) or contract money values that a pure adapter cannot supply                 |

All eight batches are now decided. Batches 1 to 7 are closed with adapters where
the engine's output is a quantity and a decline where it is not; batch 8 is
closed with ten declines because every module in it needs a database table or
contract money values that a pure adapter cannot supply. The console runs 46
engines: 33 registered in `engines-registry.ts` and 13 from the three modules
`register-all.ts` activates (4, 5 and 4). Every adapter added across these
batches ships with a parity test.

Adapters added in this run, each with a parity test: `plastering_wall`,
`steel_beam`, `foundation_below_dpc`, `concrete_takeoff`, `icf_wall`,
`masonry`, `concrete_volume`, `waterproofing`, `soffit_gutter`,
`retaining_wall`, `temporary_works`, `drywall`, `insulation`, `paint`,
`plaster_render`, `flooring`, `exterior_finish`, `wall_areas`, `drainage`,
`septic_sizing`, `plumbing_drainage`, `nec_cable`, `paving`, `demolition`,
`site_safety`.

Also in this run: `register-all.ts` activates `engines-expanded`,
`engines-phase2` and `engines-structural`, which were written but never called
outside tests. That single change took the console from 10 engines to 26. Before
writing any new adapter, check whether the engine is already registered by one
of those three modules; the answer is yes more often than not.

## Identity hardening (24 November 2026)

The b82d2f3b review left three gaps in the registration identity work. All three
are closed except the last, which is a decision rather than a task.

**1. NIN was validated in the browser only.** The form checked eleven digits;
an admin invitation, an admin edit and a direct call to the auth API never
touched the form. The rule now lives in three places, each doing a different
job: `supabase/functions/_shared/identity-validation.ts` for the admin edge
function (a 400 naming the field), `handle_new_user` for every signup path
including the API (an exception), and the form for immediate feedback.
`identity-validation.test.ts` covers the shared module; the trigger rules were
proven against production with rolled-back inserts: a short NIN and an unknown
government ID type both raise, a spaced NIN is normalised and accepted.

**2. The country list was duplicated and would drift.** It was a literal inside
the trigger, so adding a market to `countries.ts` and forgetting the SQL gave a
form that offers a country the trigger rejects. The list is now
`public.registration_countries`, seeded by
`20261124160000_identity_rules_and_country_source.sql`, and the trigger asks it.
`auth-signup-trigger.test.ts` compares that seed with `APPROVED_MARKET_CODES`,
so a country added on one side fails the suite until the other follows. Adding a
market is now one row plus one entry in `countries.ts`.

**3. NIN and government ID numbers are still stored in plaintext.** Not done,
deliberately. Masking shipped instead: the admin table shows the last four
digits (`src/lib/identity/mask.ts`) and the full value is only in the editor.
That stops a number being read off a shared screen, but it changes nothing at
rest: anyone with database or backup access still reads the value.

Encrypting at rest is a decision, not a patch, because it needs a key that no
browser holds and a read path that decrypts for the owner and for admins only.
The shape it would take: `pgcrypto` over a key in Supabase Vault, the trigger
and the admin edge function encrypting on write, a `SECURITY DEFINER` function
returning plaintext to `is_admin()` or the owner, the admin editor reading
through it, and a backfill that re-encrypts existing rows in one transaction.
The open questions are where the key lives, who may rotate it, and whether the
product should keep the full number at all rather than a hash plus last four.
Those are the owner's calls, and half-building this would break the editor
without protecting anything.

## Messaging screen, offline reach and alerts (28 November 2026)

Three things the owner asked for after using the page on a phone.

**1. Opening a conversation threw the view to the footer.** `loadMessages` ended
with `messagesEndRef.current.scrollIntoView()`, which walks up to the nearest
scrollable ancestor and, because the page is taller than the viewport, scrolls
the window too. The thread now scrolls itself: `messagesBodyRef` plus
`scrollThreadToEnd()` setting `scrollTop`, `overscroll-contain` on the list so a
scroll cannot chain to the page, and `window.scrollTo({ top: 0 })` when a
conversation opens so the view is pinned where the thread is.

**2. The thread is full screen and borderless.** An open conversation is
`fixed inset-0` on a phone and, from `lg`, a static column whose height is
measured against the viewport (`threadHeight`, from the element's own top edge)
rather than guessed with a `calc()` that would need the header and breadcrumb
heights. The empty state keeps its card chrome, because there it is a
placeholder rather than the page.

**3. An email route, and alerts.** A professional who is offline cannot answer a
platform message, so the profile now offers `mailto:` with the subject and
opening line prefilled. The address comes from `get_pro_public_email(p_slug)`
(migration `20261128100000`), which returns it only when the professional has
published one (`contact_email_public`) and is listed. It is deliberately NOT
escrow-gated like `get_pro_public_phone`: the escrow gate protects a phone
number because it rings a person, while email is opt-in, asynchronous and the
same channel the contact form already uses. That is a product decision, written
into the migration so it is not "fixed" later by accident.

Alerts live in `src/lib/notifications/message-alerts.ts`: opt-in per browser,
off by default, only while the page is hidden or unfocused, never for your own
message, tagged per thread so repeats collapse into one bubble. The bell in the
thread header asks for permission on click, because a browser ignores a
permission request with no gesture, and a refusal leaves the toggle off with a
message saying why.

Verified: 276 tests across src/pages/pro-connect, src/lib/notifications and
src/lib/**tests** in 40 files, tsc and eslint clean. The email RPC was exercised
both ways in production with the write rolled back: no opt-in returns null, and a
listed professional with the flag set returns their address.

## Worker redeployed: the CORS preflight fix is live (28 November 2026)

The preflight fix had been merged since aac35e8f and never deployed, so the live
Worker still answered `access-control-allow-headers: authorization, content-type`
and every browser call that carried `apikey` or `x-client-info` was blocked
before it left the page. That, with the missing `api.freluxtools.com` in the
CSP, was the whole of "Failed to send a request to the Edge Function".

Deployed with a Cloudflare API token: `frelux-files`, version
`56dcec60-affe-4a9b-8db4-f195758a1881`, after `tsc --noEmit` on the Worker and a
`--dry-run` bundle. Both custom domains now answer the preflight with
`authorization, content-type, apikey, x-client-info, x-client-version,
x-client-hash, x-supabase-api-version` and
`GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD`.

Verified live after the deploy: `GET /health` on both hosts, and
`GET /api/fn/price-index-api` through the gateway returning a real function
response with `access-control-allow-origin: https://freluxtools.com`.

The ad maker's function, `ad-from-url`, is on the Supabase-only list, so it is
called directly rather than relayed, per the routing rule. Its auth gate was
exercised: no token returns 401, a valid non-admin token returns 403, so the
function is reached and its admin check works. The happy path needs a real admin
session; a temporary account could not be promoted because
`prevent_role_escalation` blocks a role change made without an admin actor, which
is the right behaviour and was left alone. One admin click on the House Promos
tab is the remaining check.

Also confirmed while there: all 100 edge functions are ACTIVE, and no test
accounts were left behind.

## Pro Connect messages vanishing after send (28 November 2026)

A screen recording showed the sender typing "Hello", pressing send, the credit
balance dropping 59 to 54, and the thread still reading "Start the conversation".
The message had been saved: it was in `pro_messages` at the recording's
timestamp, alongside two earlier ones the owner also thought had failed. Sending
worked. Reading did not.

**Cause.** `getMessages` ordered with `.order("created_at ASC")`. supabase-js
takes a column and an options object, so that string is sent as a column literally
named `created_at ASC`, and production answers
`42703: column pro_messages.created_at ASC does not exist`. The function treated
the error as "no messages" and returned `[]`, and `loadMessages` then replaced
the thread with that empty list, erasing the message `handleSend` had just
appended. Reproduced against the live API: the app's query errors, the
`created_at.asc` form returns the whole thread, and as the sender under RLS it
returns all 8 messages including the recorded "Hello".

**It was not only messages.** The same SQL-style string was in 13 queries: reviews,
the member's and the admin's verification requests, verification logs, credentials,
verification documents (member and admin), and the admin report queues for pro and
worker reports and reviews. Every one errored and returned empty, so those lists
have been blank, not slow. All 13 now use `.order("col", { ascending })`.

**Two layers of fix.** The query is corrected, and `loadMessages` no longer lets a
read erase what is on screen: `getMessagesChecked` distinguishes "no messages" from
"could not load", a successful read is merged with any just-sent message it has not
caught up with, and a failed read leaves the thread alone and tells the sender.

**Guards.** Three regression tests in `Messages.test.tsx` reproduce the recording
(empty read after send, failed read after send, no duplicate once the read returns
it); reverting the merge makes two of them fail. `supabase-order-syntax.test.ts`
reads the source and fails on any `.order("col DESC")`, because a type checker
cannot see this and every mock-based test passes it.

**Lesson.** A caller that turns a database error into an empty result turns a loud
failure into a quiet one. Prefer returning the failure to the caller, as
`getMessagesChecked` does, wherever "nothing" and "could not read" mean different
things to the person looking at the screen.

## Things that are not engine work but are open

These are tracked in conversation memory and are unrelated to the batches:

- **Netlify build dies mid-prerender**: closed on 23 November 2026. A deploy
  did publish, verified from outside: the live CSP now carries
  `challenges.cloudflare.com` in `script-src` and `connect-src`, and the served
  `Messages` chunk contains the "This conversation could not be opened"
  fallback while the `InquiryThread` chunk carries the "Send reply" copy. Treat
  literal UI strings, not minified function names, as the evidence a build is
  live: imported identifiers are renamed in production bundles.
- **Admin ledger RLS: applied, verified 23 November 2026.** The earlier note said
  this migration was unapplied because the sandbox tokens returned 401; a working
  token shows it is live. `pg_policies` carries `Admins can read all <table>` on
  contractor_projects, project_invoices, project_payments, project_expenses and
  supplier_bills, each `cmd = SELECT` with `qual = is_admin()`, and every one of
  those tables has `relrowsecurity = true`. Writes remain owner-only, as the
  migration intends.
- **Market pages: full country coverage, decided 2 December 2026.** The owner
  chose to keep every country rather than thin the set to about eight. The
  pages are indexable and each carries its own title, canonical and hreflang
  alternates, so they are distinct URLs rather than duplicates of one another.
  The count today is 1,568 market URLs: 32 country hubs, 32 template hubs and
  1,504 template pages (32 markets x 47 curated templates). The earlier 1,472
  figure was 32 x 46 before the catalogue grew, and the 3,351 total has moved
  with it.
  Nothing in the build ever trimmed the list, and now nothing can do so
  quietly: `src/lib/__tests__/market-full-country-coverage.test.ts` fails if a
  market loses its landing page, if the markets x templates matrix loses a
  page, if the sitemap or prerenderer stops emitting them, or if either script
  filters or slices the market list. Sorting a copy for the schema block stays
  allowed. A future trim has to delete that gate on purpose and say why.

## Page arrangement (2 December 2026)

The owner compared `/construction-tools` with `/material-price-index` on a phone
and named the price index as the arrangement every catalogue page should use:
the hub led with a full-width search box and two rows of chips, so no tool
appeared above the fold, while the price index read as one explained page.

The arrangement now lives in `src/components/layout/PageBlocks.tsx` so it is one
implementation rather than a copy per page:

| Block         | What it is                                                                 |
| ------------- | -------------------------------------------------------------------------- |
| `PageBody`    | The page body: `max-w-6xl`, one horizontal rhythm, one bottom gap          |
| `InfoCallout` | The explanation card under the header, with optional links beside the text |
| `StatGrid`    | Three summary figures across, stacked on a phone                           |
| `Stat`        | One figure: uppercase label, the value, and how it was arrived at          |
| `FilterRow`   | The labelled control row: filters side by side on wide, stacked on mobile  |
| `FilterField` | One labelled control                                                       |
| `SectionCard` | The content card every block below the filters sits in                     |

Pages that render these cannot drift from each other: the width, spacing, card
border, label case and control height all come from the blocks. Labels are
passed in already translated, because each page owns its own copy.

Applied so far: `/material-price-index` (the source of the arrangement) and
`/construction-tools`. The hub keeps its behaviour: category routes still
navigate to `/tools/<id>`, domain and search stay in the URL, the numbered
most-used band and the recently used band keep their contents. A test in
`src/pages/ConstructionTools.test.tsx` fails if the callout, the three figures
or the three labelled filters disappear.

When migrating another page, delete its private header blocks rather than
wrapping them, and keep the figures honest: a count that comes from a registry
is fine, a number written into the page is not.

## Parapet & Concrete Fascia calculator (3 December 2026)

The first calculator added since the catalogue grew its consistency guards, so
this section doubles as the onboarding checklist for the next one. Every guard
that failed did so for a real reason, and the list below is the whole set:

| Registry                                                 | What it needed                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/config/construction-tools.ts`                       | catalogue entry: slug `parapet-fascia`, route `/parapet-fascia-calculator` |
| `src/config/tool-index.ts`                               | regenerated, never hand-edited: `npm run tools:index`                      |
| `src/App.tsx`                                            | lazy import plus a `<Route>` inside the existing `Suspense`                |
| `src/config/tool-faqs.ts`                                | a group of at least three questions                                        |
| `src/config/faq-articles.ts`                             | article body: summary, description, functions, advantages, limits          |
| `src/config/faq-longform/structure.ts`                   | long form article, 800 to 1500 words, every answer over 40 words           |
| `src/config/faq-seo.ts`                                  | search-leading title override                                              |
| `src/config/faq-spotlights.ts`                           | both placements, or the structure category test fails                      |
| `src/config/tool-stages.ts`                              | `{ slug, purpose: "calc" }` in the envelope stage                          |
| `src/config/engine-domains.ts`                           | one of the six domains; `superstructure` here                              |
| `src/config/engine-surfaces.ts`                          | surface row with module, fn, page and note                                 |
| `src/lib/ai-foundation/engines-registry.ts`              | adapter so the console can run it                                          |
| `src/lib/ai-foundation/engine-canonical.ts`              | unresolved row plus `UNRESOLVED_ENGINE_IDS` entry                          |
| `scripts/generate-sitemap.mjs` + `scripts/prerender.mjs` | route in both lists                                                        |
| `src/config/page-header-images.ts`                       | route in the structural image rule                                         |
| `scripts/lib/how-many.mjs`                               | the "how many" answer a search asks for                                    |
| `supabase/seed/tool-faq-articles.json` + migration       | `npm run faqs:sql` then `npm run faqs:apply`                               |

Three counts are written into tests on purpose and must move with the
catalogue: `catalogueSlugs.length` in
`src/config/__tests__/engine-domains.test.ts`, and both
`CONSTRUCTION_TOOLS.length` and the market product in
`src/config/__tests__/catalogue-integrity.test.ts`.

The engine (`src/lib/estimation/parapet-fascia-engine.ts`) is pure geometry:
no prices, no tax, no AI. Three typologies (blockwork, cast in place, precast
panel), an optional in situ or precast fascia, coping, damp proof course,
render and movement joints. The market changes three things: the cement pack
size, the standard cited, and nothing else about the arithmetic. Prices arrive
as a slug map through `priceLines`, so an unconfigured material keeps its
quantity and loses its money.

Two bugs were caught by writing the test expectations by hand from the printed
rules rather than reading them back from the engine:

1. `money()` was used for geometry, rounding a 0.16875 m³ coping to 0.17 m³ and
   moving every figure derived from it. Geometry now rounds to six decimals;
   only priced line totals round to currency.
2. A masonry coping was picking up the 90 kg/m³ steel assumption, inventing a
   rebar line for a bedded coping. Steel is now counted only for poured stems
   and beams.

Local environment notes: `fontkit` is a real dependency that was missing from
the sandbox's `node_modules`, which failed six BOQ PDF suites until `npm ci`
was run. `src/lib/sitemap-inventory.test.ts` reads `dist/`, so it only passes
after a real `npm run build`; a stale `dist/` fails it for reasons that have
nothing to do with the change under test.

## Shared input helper on calculator fields (4 December 2026)

A visitor opened the concrete takeoff, met three boxes labelled "Mix cement
parts", "Mix sand parts" and "Mix coarse aggregate parts", each placeholder
reading "Specified mix", left them blank and was answered with "3 fields still
need a figure". That is a dead end for anyone who is not already a builder, and
it was repeated across the catalogue in different words.

The helper is now shared rather than per page.

- `src/config/input-guidance.ts` holds the copy as data: `what`, `example`,
  `typical`, `why` and a unit for each keyed field, plus `MIX_PRESETS` and
  `mixPresetForParts`. A field is explained once and every calculator that asks
  the same question shows the same answer.
- `src/components/calculators/InputHelper.tsx` renders it: `FieldHelper` (a
  `<details>` disclosure, so it opens without script), `TypicalValueButton`,
  `GuidedField` for pages with hand-written inputs, and `MixRatioField`, which
  replaces the three blank mix boxes with one ratio choice (1:1.5:3, 1:2:4,
  1:3:6, or custom) that fills all three parts.
- `NumberField` and `SelectField` in `SpecialtyFields.tsx` take a `help` prop, so
  every specialty calculator inherits the helper by naming a key.
- The concrete takeoff now starts on 1:2:4 and shows the ratio control, so
  entering only the dimensions produces a takeoff. `mixProblem` explains an
  invalid custom mix inline instead of letting the page reach its error wall.

Rules for whoever adds the next field:

1. Add the key to `INPUT_GUIDANCE` before wiring it, and give it a real example
   with units. `input-guidance.test.ts` fails an entry with no example, a
   typical value that is not a number where one is promised, or copy that names
   a currency or a tax rate.
2. Pass `help="your-key"` on `NumberField`/`SelectField`. Do not write hint copy
   into a page: the point of the registry is that the explanation cannot drift
   between tools.
3. Leave `typical` unset where the right answer depends on a drawing or a
   supplier. A wrong typical value is worse than none, which is why the mix
   presets are labelled as the common site mixes rather than as a design.

Still to do: the 25 pages that render raw `<input className="input-field">`
rather than the shared primitives. Each needs `GuidedField` (or `help` on the
specialty fields) on the fields a newcomer cannot answer, and the fields that
block a calculation should carry a typical value. The registry already covers
the common ones (mix parts, stem thickness, steel content, coping projection,
movement joints, waste allowance); add keys as the remaining pages are visited.

## Input helper rollout (4 December 2026, second pass)

The helper is in place and covers eleven calculator pages. The audit
(`node scripts/audit-input-guidance.mjs`) now counts every page that asks for a
number, which is the honest population: eighty two calculator pages, eleven
guided, seventy one not. The first pass counted pages carrying one CSS class
and reported thirteen, which understated the gap; the corrected number is what
`UNGUIDED_PAGE_BACKLOG` in `src/config/input-guidance.test.ts` holds, and it
only falls from here. A new calculator that renders an input
without a helper fails the suite.

Converted this pass: concrete takeoff (mix ratio control and dimension help),
the six specialty calculators, CostEstimator, ScreedingCostEstimator,
PopCeilingCalculator and PopCeilingCostEstimator.

**The pattern for a page with its own `Field` wrapper.** Those pages wrap the
input in `<label>`, and `<details>` is flow content, so the helper cannot live
inside the label. Wrap it: `<div>` outside, the label unchanged inside, then
`{help ? <FieldHelper guidance={help} /> : null}` after the closing `</label>`.
The implicit label-to-input association survives because the input stays
inside the label. Keep the existing `suffix` and `error` markup; only the
wrapper element changes.

Converted in the third pass: TileCalculator, TileCostEstimator,
PaintCalculator, BuildToRoofEstimator and WallpaperCalculator, plus a `help`
prop on the shared `CalculatorInput` that BuildToRoof renders through. The
audit now reads seventeen guided and seventy three to go.

The audit has been corrected twice more, and both corrections raised the
number, which is the point of correcting it: the first version counted pages
carrying one CSS class, the second counted only pages with a literal
`type="number"`, and FoundationCalculator (which asks for figures through
`NumericInput`) was invisible to both. It now counts a page that renders any
of `type="number"`, `input-field`, `NumericInput`, `DimensionalInput`,
`NumberField`, `CalculatorInput` or `SpecialtyFields`. FoundationCalculator is
converted this pass: soil type and foundation type, with registry copy for the
three typologies and for what a wrong bearing capacity does to a footing.

Two audit corrections worth knowing: an import of `FieldHelper` is not
coverage, so the marker now requires a real `help="key"` or a rendered helper;
and free-text description boxes are not counted at all, because they need an
example rather than a unit explained.

Still to convert: FoundationCalculator (11 inputs), WallFinishEstimator (11),
FinishEstimator (9), BoqGenerator, BoqStudio, BeamAnalysis, and the rest of the
sixty six the audit lists.
These are the larger bespoke pages, so each is a pass of its own. Add the key
to `INPUT_GUIDANCE` first, then the prop; the registry test enforces the copy
rules (no currency, no tax rate, numeric typicals are numbers).

## Verification commands

```
cd <repo>
git log --oneline -1
npx tsc --noEmit -p tsconfig.app.json
npx vitest run src/lib/ai-foundation src/config
node scripts/generate-project-map.mjs   # refreshes public/studio/project-map.json
```

The engine count is reported live by the coverage card on `/admin/engine-studio`,
and by `listEngines().length` after `registerAllEngines()`. It is 46 as of
23 November 2026: 33 engine ids in `engines-registry.ts` plus 4, 5 and 4 from the
three adapter modules `register-all.ts` activates. Count the ids, not the
`registerEngine` calls: a module can re-register an engine it already declared.
