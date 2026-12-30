-- Rollback for 20261230006000_valley_gutter_prices.sql
delete from estimation_prices where notes = 'Valley gutter prices (20261230006000).';
