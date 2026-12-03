-- The accuracy report form runs as the visitor, so anon needs the table
-- privilege. The policy alone was not enough: the insert was refused with
-- permission denied, which would have failed silently on the price index for
-- every signed-out visitor.
--
-- Insert only. Nobody reads the queue without the service role, and a report
-- never changes a price on its own.
--
-- Rollback: rollback/20261203043000_price_report_grants_rollback.sql

GRANT INSERT ON public.price_accuracy_reports TO anon, authenticated;
