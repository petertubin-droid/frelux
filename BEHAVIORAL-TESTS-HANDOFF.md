# Behavioral tests & bug-fix handoff

Last updated: 2026-12-20 (Lovable chat agent). Branch: `main`. Work is pushed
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

## Verified locally
- Converter suites: 82 tests across 5 files pass.
- `tsc --noEmit -p tsconfig.app.json` passes (needs `NODE_OPTIONS=--max-old-space-size=6144` in small sandboxes).
- ESLint: 0 errors.

## Known / not fixed
- `formatNumber` treats |x| < 1e-9 as float noise, so 1 mg in tonnes prints `0 t`. Deliberate cutoff; left alone.
- CI for commits after `eb923ca` not yet confirmed green (Type Check & Test still running on f976391 and e2a1d14 at last check; Supabase Preview passed on both). E2E and Lighthouse results unknown.

## Next up
1. Confirm CI (Type Check & Test, E2E Smoke, Lighthouse, Supabase Preview) on the latest commit.
2. Cross-dimension conversions in `convertUniversal` (length to area "treated as a square", volume to mass needing density).
