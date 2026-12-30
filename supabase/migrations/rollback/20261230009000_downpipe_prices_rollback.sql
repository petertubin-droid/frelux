-- Rollback for 20261230009000_downpipe_prices.sql
delete from estimation_prices where notes = 'Downpipe prices (20261230009000).';
