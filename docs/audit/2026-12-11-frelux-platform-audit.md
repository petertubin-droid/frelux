# FRELUXTOOLS — Platform Audit

**Date:** 11 December 2026
**Commit audited:** `e30faef0` (main, after a 40-commit pull)
**Scope:** the repository at `frelux/`, plus the live public surface of
`https://freluxtools.com` (homepage and `robots.txt`).

This is a working audit, not a certificate. Every claim below is tied to a
file, a count or a live response that can be re-checked. Where something could
not be verified in this pass, it says so rather than guessing.

---

## 1. Method and what was actually verified

Inspected:

- Route table (`src/App.tsx`), the tool registry (`src/config/construction-tools.ts`),
  the premium gate (`src/config/premium-engines.ts`), the guide library
  (`src/content/calculator-guides/`), the estimation engines
  (`src/lib/estimation/`), the openings policy (`src/lib/estimation/openings.ts`),
  the database migrations (`supabase/migrations/`), the Supabase edge functions
  and the Cloudflare Worker functions.
- Measured, not assumed: registry entries parsed, routes cross-checked against
  `App.tsx`, gated routes cross-checked against the registry, guide coverage
  resolved through the route → component → file chain.
- Live: homepage HTML (title, body claims, published prices) and `robots.txt`.
- Build: `npm run build` completes (`BUILD OK: all steps completed`).
- Types: `tsc --noEmit -p tsconfig.app.json` clean.

**Not verified in this pass** (listed so it is not mistaken for "working"):

- Authenticated flows end to end: signup, subscription checkout, webhook
  fulfilment, cancellation, receipts.
- Row-level security at runtime per table (only migration text was read).
- Payment provider sandbox behaviour (Paystack, Flutterwave, NOWPayments, BTCPay).
- Live Core Web Vitals and indexation (needs Search Console and field data).
- Marketplace and Pro Connect transactional paths.
- Any AI endpoint's cost and failure behaviour under load.

---

## 2. Architecture map (measured)

| Layer                                           | Size      |
| ----------------------------------------------- | --------- |
| Route declarations in `App.tsx`                 | 441       |
| Page components (`src/pages`)                   | 190       |
| Components (`src/components`)                   | 357       |
| Estimation engines (`src/lib/estimation/*.ts`)  | 140       |
| Test files                                      | 1,777     |
| SQL migrations                                  | 846       |
| `CREATE TABLE` statements in migrations         | 511       |
| Migration files containing `ROW LEVEL SECURITY` | 199       |
| Supabase edge functions                         | 101       |
| Cloudflare Worker functions                     | 22        |
| Tools in the central registry                   | 110       |
| Guide content files                             | 60        |
| Tool routes that render a guide                 | 32 of 110 |

The registry is real and load-bearing: the sitemap generator
(`scripts/generate-sitemap.mjs`), the tool index generator
(`scripts/generate-tool-index.ts`), the navbar, the directory page and the
homepage band all read `CONSTRUCTION_TOOLS`. That is the strongest part of the
platform's architecture and it should stay the single source of truth.

---

## 3. Findings by part

### Part 2 — Central registry: strong, with three gaps

**Verified good:** 110 registry entries, 110 unique routes, every one backed by
a `Route` in `App.tsx`, and all 11 gated engines exist in the registry. Registry
records already carry slug, title, category, audience, `does`/`enters`/`gets`,
route, SEO title and description, markets, and navigation flags.

**Gap 2.1 — a second, parallel gate list.** A tool's paid status lives in
`src/config/premium-engines.ts`, not on the tool record. Nothing structurally
prevents a route rename in the registry from silently ungating a paid engine.
_Fixed this phase:_ a test now fails if any gated route is absent from the
registry.

**Gap 2.2 — a hand-typed count.** `src/pages/Metrics.tsx` advertised
`TOOLS_SHIPPED = 45` while the registry held 110. _Fixed this phase:_ the count
is derived from the registry and a test forbids a typed count returning.

**Gap 2.3 — the record has no `engine` binding and no `status`.** The registry
says what a tool does, not which engine computes it or whether it is live,
beta or withdrawn. Adding those two fields is the next structural step.

### Part 3 — Calculation integrity

**Verified good:** the engines are deterministic and separate from AI. The
openings policy is now shared: `src/lib/estimation/openings.ts` is imported by
11 non-test modules, and paint, plaster, tile, timber frame, drywall,
insulation and waterproofing all read it. Wall finish distributes openings
across all four walls.

**Gap 3.1 — wallpaper still owns a private opening model**
(`src/lib/calculators/wallpaper-calculator.ts`), deducting at 100% of opening
area. That deduction is correct for a covering that does not wrap reveals, but
the _inputs_ are private and cannot express several opening sizes. Decision
needed from the owner before changing what a customer buys.

**Gap 3.2 — no calculation version on results.** The brief asks every
calculation to carry a version. None does today, so a saved estimate cannot be
told apart from one produced by a later engine.

**Gap 3.3 — safety-critical tools are correctly disclaimed** (structural,
foundation, retaining wall, earthworks all state preliminary status), but the
disclaimer text is per-page prose rather than a shared, testable constant.

### Part 4 — Material price intelligence

**Verified good:** the homepage states each price with a verification date, and
the "no invented prices" rule is implemented (unpriced lines show as unpriced).
Price provenance is attributed per supplier quote.

**Not verified:** collection automation, anomaly detection, duplicate detection,
stale-price flagging at scale. The brief's five visible statuses (verified
market, reported supplier, configured, user-provided, unavailable) exist in
spirit in the price book but are not yet a single typed field across surfaces.

### Part 5 — Unified estimation workflow

**Verified good:** plan presets → room schedule → calculators → BOQ is wired,
and the Plan Studio now hands a drafted preset to every calculator (landed in
the 40-commit pull). Room edits survive the trip to the estimator.

**Gap 5.1 — no revision history.** The brief asks users to compare previous
estimates. There is no estimate revision store, so a changed dimension
overwrites rather than versions.

### Part 6 — SEO

**Verified live:** `robots.txt` is unusually thorough — per-pillar allows,
explicit disallows for private routes, and named allowances for AI crawlers and
ad crawlers. Sitemap is declared at the canonical domain.

**Gap 6.1 — the homepage contradicts itself on tool count.** The `<title>` says
"110+ Free Construction Calculators" while the body says "100+ engineering,
structural, MEP and finishing calculators". Both are derived from different
sources. Same class of defect as Gap 2.2.

**Gap 6.2 — 78 of 110 tool routes render no guide block.** The SEO guide
registry has 60 content files; only 32 routed tool pages render one. Thin
calculator pages are the platform's largest remaining organic-search weakness.

**Gap 6.3 — no indexation or Core Web Vitals monitoring.** The brief asks for an
impressions/clicks/CTR/indexed-pages report; nothing in the repo records it.

### Part 7 — Subscription and monetization

**Verified good:** entitlements are read through one hook
(`useEngineAccess` → `engineAccessFor`), and an unknown entitlement state is
treated as entitled so a paying customer is never locked out by a slow load.
That is the right failure direction.

**Gap 7.1 — published plans versus backend permissions are not test-linked.**
Nothing asserts that the number of gated tools on the pricing page equals the
number of engines in `PREMIUM_ENGINES`. The homepage currently says "Eleven
heavier engineering tools", which matches today by luck, not by test.

**Gap 7.2 — AI allowances** are credit-based per the credit functions, but the
allowance is not expressed in the registry or the plan definition.

### Part 8 — Internal promotion

**Gap 8.1 — promotions are static components,** not a managed placement system
with impressions, clicks and frequency caps. Related-tool links exist
(`src/lib/tools/related-tools.ts`), which is the natural seed for it.

### Part 9 — Mobile and UX

**Not verified this pass.** The brief's site-use case (phone in hand, on site,
sunlight, gloves) needs device testing, not code reading. Flagged for the UX
phase rather than guessed at.

### Part 10 — Internationalization

**Verified good:** market code drives currency, units, block and bag sizes and
price book selection; tools whose trade vocabulary is regional are marked with
`markets` and withheld elsewhere (two tools are Nigeria-only).

**Gap 10.1 — design standard references** (Eurocode, BS, IBC/IRC editions) are
present in some engineering engines but not surfaced as a per-result field.

### Part 11 — Security

**Verified good:** no service-role key in frontend code (the only match is a
redaction pattern in error handling); payments run through edge functions, not
the browser.

**RLS coverage, proved 11 Dec (phase 2).** `scripts/rls-coverage.mjs` reads every
migration in the order Postgres applies them and classifies each table. The
result, with the full table-by-table matrix in `docs/audit/rls-coverage.md`:

- 846 migrations read, 623 tables created, 236 of them carrying a user column.
- **0 user-scoped tables have RLS never enabled.** The first draft of the
  checker reported 99, then 17: the first number was a broken policy-name
  regex, the second was counting policies that scope through `is_admin()` and
  friends as unscoped. Both were corrected before this figure was believed.
- 17 user-scoped tables run RLS with no policy, which denies every client read
  and write. Spot-checked: they are service-role-only ledgers such as
  `user_roles` and `subscription_purchases`, which revoke `anon` and
  `authenticated` outright.
- 2 user-scoped tables carry a client policy that does not scope to the caller,
  both deliberate and now named in the test that guards them:
  `archie_legal_documents` (read published or archived, no client write policy)
  and `rewarded_ad_events` (insert-only ledger, reads denied).

**Gap 11.2 — cross-user isolation has no runtime test.** The schema proof is
static: it cannot see a policy changed in the Supabase dashboard, and it does not
attempt to read user A's project as user B. That needs a seeded test database
with two accounts, which is the next security step.

**Gap 11.3 — `rewarded_ad_events` insert policy does not bind `user_id` to the
caller.** A signed-in client can insert an event row naming another user's id.
Reads are denied and the reward is credited server-side, so this is not a direct
credit-granting path, but the column should be constrained. Not changed here:
the rewarded-ad flow writes before auth in some paths and needs its own test.

### Part 12 — Analytics

**Gap 12.1 — no internal admin performance dashboard** covering registrations,
calculator usage, completed estimates, BOQ exports, conversions and churn. The
data exists in tables; the read model does not.

---

## 4. Critical defects found and their status

| #   | Defect                                                                                        | Severity        | Status                |
| --- | --------------------------------------------------------------------------------------------- | --------------- | --------------------- |
| 1   | Wall finish deducted every room's openings from wall A only, overstating finished area        | High            | Fixed (`aba873b8`)    |
| 2   | Paint deducted openings with a private rule; a vent was kept by paint and deducted by plaster | High            | Fixed (`8972a039`)    |
| 3   | Tile took one combined opening figure, so a door was deducted in full                         | Medium          | Fixed (`1e860fb4`)    |
| 4   | Timber frame could not express two opening sizes on one wall                                  | Medium          | Fixed (`99b1f439`)    |
| 5   | Public metrics page understated tools 45 vs 110                                               | Medium          | Fixed (this commit)   |
| 6   | Gated routes were not test-linked to the registry                                             | Medium          | Fixed (this commit)   |
| 7   | Homepage title and body state different tool counts                                           | Low             | Open                  |
| 8   | 78 tool pages render no guide                                                                 | High (organic)  | Open                  |
| 9   | Wallpaper keeps a private opening model                                                       | Medium          | Open, decision needed |
| 10  | No estimate revision history                                                                  | Medium          | Open                  |
| 11  | RLS coverage per table unproven                                                               | High (security) | Open                  |
| 12  | No calculation version stamped on results                                                     | Medium          | Open                  |

---

## 5. Prioritised roadmap

**Phase 1 (done):** registry-derived counts; gated routes test-linked to the
registry; audit baseline.

**Phase 2 (part done):** RLS coverage checker and test (`scripts/rls-coverage.mjs`,
`src/lib/security/rls-coverage.test.ts`); matrix at `docs/audit/rls-coverage.md`.

**Phase 2b — trust and correctness:** calculation version on every result;
wallpaper onto shared opening rows with whole-area deduction (owner decision);
design-standard field on engineering results; the disclaimer constant shared and
tested.

**Phase 3 — security proof:** generate the table × RLS matrix from migrations
and fail CI where a table has no policy; add a cross-user isolation test for
projects, estimates, files and billing rows.

**Phase 4 — SEO:** close the homepage count contradiction from the registry;
write guides for the highest-intent tools first (paint, tile, POP, screeding,
BOQ) rather than all 78; add indexation and CWV reporting.

**Phase 5 — workflow:** estimate revision history; propagate plan changes with a
diff view; connect saved estimate to actual expenditure.

**Phase 6 — monetization and promotion:** plan entitlement test against
`PREMIUM_ENGINES`; managed promotional placements with impression and click
tracking, respecting the paid ad-free promise.

**Phase 7 — analytics:** internal admin dashboard from existing tables.

**Phase 8 — mobile:** device testing and field-use fixes.

---

## 6. What this phase changed

- `src/config/tool-count.ts` — added `TOOLS_SHIPPED`, derived from the registry.
- `src/pages/Metrics.tsx` — uses the derived count instead of a typed 45.
- `src/config/tool-count.test.ts` — new: the published count equals the registry,
  no page may type its own, and every gated engine route exists in the registry.
- This report.

**Tests:** `npx vitest run src/config/tool-count.test.ts src/pages/Metrics.test.tsx`
→ 6 passed. Typecheck clean. `npm run build` → BUILD OK.

## 7. Remaining risks

- The metrics page still publishes test counts (6,627 tests, 764 files) that were
  last verified on 4 October 2026; the suite is now 1,777 test files. Left
  unchanged rather than guessed: the honest fix is to derive it in CI.
- Guide coverage is counted by routed component; a hub that delegates to a
  calculator was not followed through, so 32 of 110 is a floor, not a ceiling.
- RLS and payment fulfilment remain unproven until Phase 3.
