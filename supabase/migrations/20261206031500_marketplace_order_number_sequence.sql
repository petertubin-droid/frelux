-- The order number generator returned NULL on every call.
--
-- It derived the number from pg_get_serial_sequence('marketplace_orders','id'),
-- but that table's key is a uuid, so the lookup returns NULL, nextval(NULL)
-- yields NULL and the function hands back NULL. order_number is NOT NULL, so
-- the first real order would have failed at the insert with a constraint error
-- rather than a wrong number, which is the only reason this stayed quiet: the
-- table is still empty.
--
-- The number now comes from its own sequence, so it is stable, gap tolerant and
-- independent of how the primary key is generated.

create sequence if not exists public.marketplace_order_number_seq;

create or replace function public.generate_marketplace_order_number()
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $function$
declare
  seq_val bigint;
begin
  seq_val := nextval('public.marketplace_order_number_seq');
  return 'FRLX-ORD-' || lpad(seq_val::text, 6, '0');
end;
$function$;

comment on function public.generate_marketplace_order_number() is
  'Order number FRLX-ORD-nnnnnn from marketplace_order_number_seq. Previously NULL because the table key is a uuid.';
