# Behavioral tests & bug-fix handoff

Last updated: 2026-12-21 (Lovable chat agent, quotes batch). Branch: `main`. Work is pushed
in small batches; each entry lists its commit.

## Done

| Commit | Area | What changed |
| --- | --- | --- |
| eb923ca | CI | Typed Dashboard section fallback and QuoteShare mocks so `tsc` passes |
| 1bf397b, 6dceab6, 58f4f36 | Calculators / invites | WaterTankSizing shows only the selected shape's dimensions; BoltTorque validates diameter first; CladdingSheets float overcount (16.1 m / 1150 mm = 14 sheets); AcceptInvitation unknown roles + refresh failure |
| cc28788 | DiasporaInvite | No Accept button on missing token; rejected accept no longer spins forever |
| e302683 | MarketplaceHome | Duplicate product fetch / loading flash when categories arrive |
| f976391 | UnitConverter (length, temperature) | Decimal comma `2,5` refused with a hint; hex/binary refused; tiny results no longer print `0` |
| (this batch) | UnitConverter (area, volume, weight) | Results printed raw record keys (`gal_imp`, `ton_us`, `bag50`, `m2`); now `imp gal`, `US tons`, `bags (50 kg)`, `m²` via `AREA_SHORT` / `VOLUME_SHORT` / `MASS_SHORT`. New `UnitConverter.quantities.behavior.test.tsx` (10 tests): two gallons, three tons, cement bags, land units, tiny areas/weights, negative/comma/hex input |
| (next batch) | Steel weight | Equal angle with thickness ≥ leg (e.g. 50 leg, 60 thick) returned a positive but meaningless weight; now refused. `steel-weight.angle-geometry.test.ts`. Steel page behavioral tests already covered blank/zero/negative input and conversions. 692 steel/engineering tests pass. |
| (this batch) | UnitConverter (All units, cross-dimension) | New `UnitConverter.cross-dimension.behavior.test.tsx` (7 tests, hand-worked): 12 ft as a square = 13.378 m², 100 m² → 10 m side; 2 m cube = 8 m³, 1,000 L → 1 m; 50 m² × 0.1 m = 5 m³, × 0.15 = 7.5, back to 50 m²; depth 0 / blank / negative refused; 20 t at 1,600 kg/m³ = 12.5 m³, 2 m³ at 2,400 = 4.8 t, blank density refused; area/length → weight refused; pressure → length refused. **Bugs fixed:** (1) area or length → weight showed Material and Density fields although the conversion is always refused; they now appear only for volume ↔ weight; (2) the "Weight and X need a volume and a density" note showed for weight ↔ pressure/time etc. (untrue) and never for weight ↔ area/length (where it is true); now the reverse. |
| (this batch) | UnitConverter (Area & land plots, Roofing rise/run) | New `UnitConverter.plots-pitch.behavior.test.tsx` (6 tests): 60 × 120 ft = 668.9 m² / 7,200 ft² / 800 yd² / 0.165 acres / 0.0669 ha / 6.05 per acre; 50 × 100 ft preset loads 50/100 into the fields, 464.52 m², 8.71 per acre; custom 30 × 40 m = 1,200 m², 12,917 ft², 0.297 acres, 0.12 ha; rise 1/run 2 and 6/12 = 26.57°, 1/1 = 45°; run 0/blank/negative asks for a measurement. **Fixed:** a blank, zero or negative custom plot side left every row "n/a" with no reason; the page now names the side ("Width: enter a number.", "Depth: enter a size above 0.", "Depth: cannot be negative."). |
| (this batch) | Quotes pipeline (`/quotes`) | Route is not auth-guarded and the page never cleared its loading state for a signed-out visitor: endless "Loading your quotes". Now a Sign in prompt (`/login?redirect=/quotes`), loading only while auth resolves, and quotes cleared on sign-out. New `QuotePipeline.behavior.test.tsx` (8 tests, hand-worked): NGN 1,250,000.50 and USD 2,000 open kept apart, 50% acceptance (1 of 2 answered), 2 worth a call (5 and 4 days quiet; viewed yesterday not chased), Edit hidden on approved, stage filter/search, Try again recovers, empty state. |
| (this batch) | Design plans (`/design-plans`) | New `DesignPlans.behavior.test.tsx` (5 tests, no defect found): in NG, GB and US every building type lists exactly six plans ordered Economy, Economy, Standard, Standard, Luxury, Luxury; the headline "N building types, M plans" matches what is listed; each row links to `/build-to-roof-estimator?plan=<id>&type=<key>` and shows that plan's own area, spaces, openings and footprint; no two rows open the same plan. |
| (this batch) | Building types (`/building-types`) | Cards said "1 bedrooms"; now "1 bedroom". Floor areas used `useAreaUnit(useMarketAreaUnit())`, which seeds state once, so a market that resolved or changed after first paint kept the old unit (m² shown to a sq ft market); the page has no unit switch, so it now follows the market directly. New `BuildingTypes.behavior.test.tsx` (5 tests): every catalogue type listed once, category chip counts sum to the catalogue and each anchors a section, per-type room count and m² area, sq ft at 1 m² = 10.7639 sq ft, market change re-reads areas, ItemList count/URLs match. |
| (this batch, 2026-12-21) | Build expense tracker (`/build-expense-tracker`) | New `BuildExpenseTracker.behavior.test.tsx` (7 tests, hand-worked): Record stays disabled without purpose / amount > 0 / rate > 0; $1,000 × 1,500 = ₦1,500,000 site equivalent; $1,000 @ 1,500 + $500 @ 1,601 = ₦2,300,500, $1,500 sent, average 1533.67, 2 missing receipts; funding currency locks after the first transfer; ledger and currency survive reopening; negative category budget clamps to 0 (₦75m → ₦72.5m); vendor search and confirm-before-delete. **Fixed** (`build-expense-tracker.csv-safety.test.ts`, 4 tests): (1) audit CSV wrote free text raw, so a title like `=HYPERLINK(...)` ran as a formula in Excel/Sheets; cells starting with = + - @ are now prefixed with `'`; (2) CSV and the average-rate label rounded rates to 2 decimals, so GHS/NGN 0.0095 became 0.01 (~5% off); CSV now writes the rate unrounded and the average keeps 6 significant figures (naira rates still read 1533.67). |

## Verified locally
- 2026-12-21: CI (Type Check & Test, E2E Smoke, Lighthouse, Supabase Preview) green on `0385278a`. Converter suites: 56 page tests / 6 files and engine tests pass; ESLint 0 errors.
- Converter suites: 82 tests across 5 files pass.
- `tsc --noEmit -p tsconfig.app.json` passes (needs `NODE_OPTIONS=--max-old-space-size=6144` in small sandboxes).
- ESLint: 0 errors.

## Known / not fixed
- CI on `e2a1d14` / `85bef6d` failed only the bundle budget step (entry chunk 126 KB vs 125 KB); later commits passed it. `b26d907` failed `no-product-snippets.test.ts` (owner's SEO batch); `8ffbeed` was still running at 11:20 UTC 2026-12-21.
- Expense tracker receipt upload (image resize, 5-image cap, non-image rejection) has no page test yet.
- `formatNumber` treats |x| < 1e-9 as float noise, so 1 mg in tonnes prints `0 t`. Deliberate cutoff; left alone.

## Next up
1. Confirm CI on `fe728ee1`, `98a8651e` and the quotes batch (Type Check & Test was still running on the converter commits at 05:30 UTC).
2. Pages still without any test: MarketLanding, CaseStudies, CaseStudyDetail, MarketTemplates, BuildingTypeDetail, Faq, DiasporaProject, DocumentStudio. Then: other non-calculator pages listed in `docs/BEHAVIOURAL-TESTS-HANDOFF.md` priorities, or flows (marketplace, rewards, warranty) that recent fix commits touched without page tests.
