-- Rollback for 20261230004000_roof_covering_prices_batch5.sql
delete from estimation_prices where notes = 'Roof covering batch 5 (20261230004000).';
