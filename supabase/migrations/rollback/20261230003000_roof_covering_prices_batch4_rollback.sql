-- Rollback for 20261230003000_roof_covering_prices_batch4.sql
delete from estimation_prices where notes = 'Roof covering batch 4 (20261230003000).';
