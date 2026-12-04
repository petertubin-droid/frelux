-- =========================================================
-- Acrow steel prop and formwork: sizes, deck systems, column restraint, hire
-- Migration: 20261204090000_acrow_formwork_materials.sql
--
-- The slab prop & formwork estimator now covers beams and columns, picks the
-- BS 4074 prop size for the working height, offers marine boards and modular
-- steel panels on timber, H20 or steel channel bearers, and lets the buyer
-- choose between buying the steel items and hiring them by the day or week.
--
-- Each item the takeoff can price needs a catalogue row so the Material Price
-- Index, the weekly scan and admin price entry can attach prices to it. Hire
-- rates are separate rows (suffix -hire-day / -hire-week) because a hire rate
-- and a purchase price are different numbers for the same item.
--
-- No prices are seeded here. FRELUX has not surveyed these rates, so every
-- market shows an entry box until a price is recorded; nothing is converted or
-- guessed. Sizes 1 and 2 reuse the existing 'steel-prop-3m' row.
-- =========================================================

select set_config(
  'app.governance_rationale',
  'Add Acrow prop size, deck system, column restraint and hire-rate materials for the slab prop and formwork estimator',
  true
);

insert into public.estimation_materials (name, slug, category, notes, base_price, is_active)
select v.name, v.slug, v.category, v.notes, 0, true
from (values
  ('Acrow prop, Size 0 (1.07-1.83 m)', 'acrow-prop-size-0', 'fixings', 'BS 4074 Size 0 adjustable steel prop.'),
  ('Acrow prop, Size 3 (2.59-3.96 m)', 'acrow-prop-size-3', 'fixings', 'BS 4074 Size 3 adjustable steel prop.'),
  ('Acrow prop, Size 4 (3.20-4.88 m)', 'acrow-prop-size-4', 'fixings', 'BS 4074 Size 4 adjustable steel prop.'),
  ('Prop forkhead / U-head', 'prop-forkhead', 'fixings', 'Head fitting that seats the bearer on a prop. One per prop.'),
  ('Marine board, 1220 x 2440 mm', 'marine-board-sheet', 'carpentry', 'Film-faced marine plywood sheet for formwork decks.'),
  ('Modular steel formwork panel, 600 x 1200 mm', 'steel-formwork-panel-600x1200', 'fixings', 'Reusable steel deck or wall form panel.'),
  ('Modular steel formwork panel, 500 x 1000 mm', 'steel-formwork-panel-500x1000', 'fixings', 'Reusable steel deck or wall form panel.'),
  ('H20 timber formwork beam (per metre)', 'h20-beam-per-m', 'carpentry', 'Engineered timber I-beam used as formwork bearers and joists.'),
  ('Steel channel formwork bearer (per metre)', 'steel-channel-bearer-per-m', 'fixings', 'Steel channel used as a primary bearer on props.'),
  ('Push-pull prop (column alignment)', 'push-pull-prop', 'fixings', 'Adjustable raking prop that holds column forms plumb.'),
  ('Column clamp set', 'column-clamp-set', 'fixings', 'Set of clamps that close one ring around a column form.'),
  ('Formwork release oil (per litre)', 'formwork-release-oil-litre', 'general', 'Mould oil applied to the form face before concreting.')
) as v(name, slug, category, notes)
where not exists (
  select 1 from public.estimation_materials m where m.slug = v.slug
);

-- Hire rates for the reusable items, per day and per week.
insert into public.estimation_materials (name, slug, category, notes, base_price, is_active)
select
  b.name || ' - hire per ' || p.period,
  b.slug || '-hire-' || p.period,
  'general',
  'Hire rate for one ' || b.unit || ' per ' || p.period || '. Enter the supplier quote; FRELUX does not survey hire rates.',
  0,
  true
from (values
  ('Adjustable steel prop (acrow), 3 m', 'steel-prop-3m', 'prop'),
  ('Acrow prop, Size 0', 'acrow-prop-size-0', 'prop'),
  ('Acrow prop, Size 3', 'acrow-prop-size-3', 'prop'),
  ('Acrow prop, Size 4', 'acrow-prop-size-4', 'prop'),
  ('Prop forkhead / U-head', 'prop-forkhead', 'piece'),
  ('Modular steel formwork panel, 600 x 1200 mm', 'steel-formwork-panel-600x1200', 'panel'),
  ('Modular steel formwork panel, 500 x 1000 mm', 'steel-formwork-panel-500x1000', 'panel'),
  ('H20 timber formwork beam', 'h20-beam-per-m', 'metre'),
  ('Steel channel formwork bearer', 'steel-channel-bearer-per-m', 'metre'),
  ('Push-pull prop', 'push-pull-prop', 'prop'),
  ('Column clamp set', 'column-clamp-set', 'set')
) as b(name, slug, unit)
cross join (values ('day'), ('week')) as p(period)
where not exists (
  select 1 from public.estimation_materials m where m.slug = b.slug || '-hire-' || p.period
);

-- Defaults the page starts from; every one is an input the visitor can change.
insert into public.estimation_calc_rules
  (calculator_type, rule_key, rule_value, rule_status, is_active)
select v.calc_type, v.rule_key, v.rule_value::jsonb, 'admin_configured', true
from (values
  ('slab_formwork_props', 'beam_prop_spacing_m', '{"value": 1.2}'),
  ('slab_formwork_props', 'clamp_spacing_m', '{"value": 0.6}'),
  ('slab_formwork_props', 'push_pull_per_column', '{"value": 2}'),
  ('slab_formwork_props', 'release_oil_coverage_m2_per_l', '{"value": 25}'),
  ('slab_formwork_props', 'hire_days', '{"value": 14}')
) as v(calc_type, rule_key, rule_value)
where not exists (
  select 1 from public.estimation_calc_rules r
  where r.calculator_type = v.calc_type and r.rule_key = v.rule_key
);
