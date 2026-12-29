-- Rollback for 20261230000000_roof_covering_prices_batch1.sql
delete from estimation_prices where notes = 'Roof covering batch 1 (20261230000000).';
