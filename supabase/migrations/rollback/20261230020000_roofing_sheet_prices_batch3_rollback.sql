-- Rollback for 20261230020000_roofing_sheet_prices_batch3.sql
begin;
delete from estimation_prices where notes = 'Roofing sheet prices batch 3 (20261230020000).';
update estimation_prices p set is_active = true
from estimation_materials m
where m.id = p.ref_id and m.slug = 'roofing-sheet-per-piece' and p.price_type = 'material'
  and not p.is_active and p.market in ('ES', 'IT', 'PL', 'SE', 'NL', 'AT', 'NZ', 'PT')
  and p.price_source like 'FX reference from the live NG book%'
  and not exists (
    select 1 from estimation_prices q
    where q.ref_id = p.ref_id and q.price_type = 'material' and q.market = p.market and q.is_active
  );
commit;
