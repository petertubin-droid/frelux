-- =========================================================
-- Temporary works materials: slab propping, formwork, and access scaffold
-- Migration: 20261203160000_temporary_works_materials.sql
--
-- Two calculators need materials the catalogue did not carry:
--
--   * slab prop & formwork   steel props, and the scaffold members the
--                            temporary works takeoff also uses
--   * external scaffolding   tube and fitting members, plus bamboo, which is
--                            the normal access scaffold on a great many West
--                            African sites and was missing from the price book
--                            altogether
--
-- Prices below are FRELUX reference prices for Nigeria, recorded as `reference`
-- with that provenance in price_source. They are a starting figure for a
-- takeoff, not a market survey: the calculators let the buyer replace any line
-- with their own supplier quote, and a weekly scan replaces reference rows the
-- way it already does for the rest of the book. No price is invented for a
-- market we have not surveyed, so outside Nigeria these lines show an entry box
-- rather than a converted guess.
-- =========================================================

-- Estimation rules are governance-audited: the trigger refuses an INSERT that
-- does not say why it happened. The rationale is set for this transaction only.
select set_config(
  'app.governance_rationale',
  'Seed temporary works materials, reference prices and calculator defaults for the slab prop and formwork and external scaffolding calculators',
  true
);

-- 1. Materials ------------------------------------------------------------
insert into public.estimation_materials (name, slug, category, notes, base_price, is_active)
select v.name, v.slug, v.category, v.notes, 0, true
from (values
  ('Adjustable steel prop (acrow), 3 m', 'steel-prop-3m', 'fixings',
   'Telescopic steel prop used to carry slab formwork. Usually hired on short jobs; priced here as a purchase item.'),
  ('Scaffold tube, 48.3 mm (per metre)', 'scaffold-tube-per-m', 'fixings',
   'Steel scaffold tube, cut to the standards, ledgers and transoms the takeoff counts.'),
  ('Scaffold right-angle coupler', 'scaffold-coupler', 'fixings',
   'Coupler joining a ledger or transom to a standard. Two are needed at every member end.'),
  ('Scaffold board, 225 x 38 mm (per metre)', 'scaffold-board-per-m', 'carpentry',
   'Timber scaffold board forming the working deck.'),
  ('Scaffold wall tie', 'scaffold-tie', 'fixings',
   'Tie anchoring the scaffold to the building at the grid the takeoff uses.'),
  ('Scaffold debris netting (per m2)', 'scaffold-netting-per-m2', 'general',
   'Debris netting wrapped around the elevation. Adds wind load: the tie pattern must be checked before sheeting.'),
  ('Bamboo pole, 6 m', 'bamboo-pole-6m', 'carpentry',
   'Bamboo scaffold pole, 6 m stock. Standards, ledgers and transoms are cut from these poles.'),
  ('Bamboo lashing rope (per metre)', 'bamboo-lashing-per-m', 'fixings',
   'Lashing rope for bamboo scaffold joints, about 1.5 m per joint.'),
  ('Bamboo scaffold plank (per metre)', 'bamboo-plank-per-m', 'carpentry',
   'Split bamboo plank forming the working deck on a bamboo scaffold.')
) as v(name, slug, category, notes)
where not exists (
  select 1 from public.estimation_materials m where m.slug = v.slug
);

-- 2. Nigeria reference prices --------------------------------------------
insert into public.estimation_prices
  (price_type, ref_id, price, currency, market, origin, price_source, effective_date, is_active)
select
  'material',
  m.id,
  v.price,
  'NGN',
  'NG',
  'reference',
  'FRELUX reference price 2026-12 (indicative; replace with your supplier quote)',
  date '2026-12-03',
  true
from (values
  ('steel-prop-3m', 35000.00),
  ('scaffold-tube-per-m', 1800.00),
  ('scaffold-coupler', 2000.00),
  ('scaffold-board-per-m', 2200.00),
  ('scaffold-tie', 1500.00),
  ('scaffold-netting-per-m2', 900.00),
  ('bamboo-pole-6m', 2000.00),
  ('bamboo-lashing-per-m', 250.00),
  ('bamboo-plank-per-m', 1200.00)
) as v(slug, price)
join public.estimation_materials m on m.slug = v.slug
where not exists (
  select 1 from public.estimation_prices p
  where p.ref_id = m.id and p.market = 'NG' and p.price_type = 'material'
);

-- 3. Calculator rules ----------------------------------------------------
-- Nothing here is a structural rule: these are the defaults the two pages
-- start from, and every one of them is an input the visitor can change. They
-- live in the rules table so an admin can retune a market without a deploy.
insert into public.estimation_calc_rules
  (calculator_type, rule_key, rule_value, rule_status, is_active)
select v.calc_type, v.rule_key, v.rule_value::jsonb, 'admin_configured', true
from (values
  ('slab_formwork_props', 'prop_grid_m', '{"value": 1.2}'),
  ('slab_formwork_props', 'joist_spacing_m', '{"value": 0.4}'),
  ('slab_formwork_props', 'waste_percent', '{"value": 7.5}'),
  ('slab_formwork_props', 'reuse_cycles', '{"value": 4}'),
  ('external_scaffold', 'lift_height_m', '{"value": 2}'),
  ('external_scaffold', 'bay_length_m', '{"value": 2.4}'),
  ('external_scaffold', 'boards_per_bay', '{"value": 4}'),
  ('external_scaffold', 'tie_spacing_m', '{"value": 4}'),
  ('external_scaffold', 'deck_width_m', '{"value": 1.05}')
) as v(calc_type, rule_key, rule_value)
where not exists (
  select 1 from public.estimation_calc_rules r
  where r.calculator_type = v.calc_type and r.rule_key = v.rule_key
);
