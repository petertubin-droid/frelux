-- Rollback for 20261230008000_eaves_gutter_prices.sql
delete from estimation_prices where notes = 'Eaves gutter prices (20261230008000).';
