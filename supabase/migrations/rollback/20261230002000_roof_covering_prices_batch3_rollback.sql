-- Rollback for 20261230002000_roof_covering_prices_batch3.sql
delete from estimation_prices where notes = 'Roof covering batch 3 (20261230002000).';
