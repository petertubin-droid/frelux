-- Rollback for 20261230010000_gutter_bracket_prices.sql
delete from estimation_prices where notes = 'Gutter bracket prices (20261230010000).';
