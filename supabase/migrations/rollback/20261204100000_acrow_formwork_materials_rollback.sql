-- Rollback for 20261204100000_acrow_formwork_materials.sql
--
-- Removes exactly what that migration added and nothing else. Prices are never
-- touched: the migration seeds none, and a price an admin or the weekly scan
-- attached to one of these materials is real work that must survive a rollback
-- of the catalogue rows. Deleting a material row would cascade those prices, so
-- the guard below refuses instead of destroying them silently.

do $$
declare
  priced int;
begin
  select count(*) into priced
  from public.estimation_prices p
  join public.estimation_materials m on m.id = p.ref_id
  where p.price_type = 'material'
    and (
      m.slug in (
        'acrow-prop-size-0', 'acrow-prop-size-3', 'acrow-prop-size-4',
        'prop-forkhead', 'marine-board-sheet',
        'steel-formwork-panel-600x1200', 'steel-formwork-panel-500x1000',
        'h20-beam-per-m', 'steel-channel-bearer-per-m', 'push-pull-prop',
        'column-clamp-set', 'formwork-release-oil-litre'
      )
      or m.slug ~ '^(' ||
        'steel-prop-3m|acrow-prop-size-0|acrow-prop-size-3|acrow-prop-size-4|' ||
        'prop-forkhead|steel-formwork-panel-600x1200|steel-formwork-panel-500x1000|' ||
        'h20-beam-per-m|steel-channel-bearer-per-m|push-pull-prop|column-clamp-set' ||
        ')-hire-(day|week)$'
    );

  if priced > 0 then
    raise exception
      'Refusing to roll back: % price row(s) reference these materials. Remove or re-point the prices first so recorded supplier quotes are not destroyed.',
      priced;
  end if;
end $$;

-- Calculator defaults added by the migration. Only the five keys it inserted.
delete from public.estimation_calc_rules
where calculator_type = 'slab_formwork_props'
  and rule_key in (
    'beam_prop_spacing_m',
    'clamp_spacing_m',
    'push_pull_per_column',
    'release_oil_coverage_m2_per_l',
    'hire_days'
  );

-- Hire-rate catalogue rows (they carry no price after the guard above).
delete from public.estimation_materials
where slug ~ '^(steel-prop-3m|acrow-prop-size-0|acrow-prop-size-3|acrow-prop-size-4|prop-forkhead|steel-formwork-panel-600x1200|steel-formwork-panel-500x1000|h20-beam-per-m|steel-channel-bearer-per-m|push-pull-prop|column-clamp-set)-hire-(day|week)$';

-- Purchase catalogue rows. steel-prop-3m is deliberately NOT deleted: sizes 1
-- and 2 reuse it and it predates this migration.
delete from public.estimation_materials
where slug in (
  'acrow-prop-size-0', 'acrow-prop-size-3', 'acrow-prop-size-4',
  'prop-forkhead', 'marine-board-sheet',
  'steel-formwork-panel-600x1200', 'steel-formwork-panel-500x1000',
  'h20-beam-per-m', 'steel-channel-bearer-per-m', 'push-pull-prop',
  'column-clamp-set', 'formwork-release-oil-litre'
);
