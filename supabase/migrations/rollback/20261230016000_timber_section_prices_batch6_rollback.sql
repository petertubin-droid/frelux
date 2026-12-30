-- Rollback for 20261230016000_timber_section_prices_batch6.sql
begin;
delete from estimation_prices where notes = 'Timber section prices batch 6 (20261230016000).';
update estimation_prices p set is_active = true
from estimation_materials m
where m.id = p.ref_id and m.slug = 'timber-per-m' and p.price_type = 'material'
  and not p.is_active and p.market in ('BE', 'MY', 'PH', 'TR')
  and p.price_source like 'FX reference from the live NG book%'
  and not exists (
    select 1 from estimation_prices q
    where q.ref_id = p.ref_id and q.price_type = 'material' and q.market = p.market and q.is_active
  );
commit;
