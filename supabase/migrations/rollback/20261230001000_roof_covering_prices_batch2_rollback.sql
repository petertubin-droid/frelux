-- Rollback for 20261230001000_roof_covering_prices_batch2.sql
delete from estimation_prices where notes = 'Roof covering batch 2 (20261230001000).';
-- Restore batch 1's ex-VAT UK figures.
update estimation_prices p set price = 1.47 from estimation_materials m
 where m.id = p.ref_id and m.slug = 'concrete-roof-tile-per-piece' and p.market = 'GB' and p.notes = 'Roof covering batch 1 (20261230000000).';
update estimation_prices p set price = 2.25 from estimation_materials m
 where m.id = p.ref_id and m.slug = 'natural-slate-per-piece' and p.market = 'GB' and p.notes = 'Roof covering batch 1 (20261230000000).';
