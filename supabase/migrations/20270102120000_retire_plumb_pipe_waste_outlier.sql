-- =========================================================
-- 20270102120000_retire_plumb_pipe_waste_outlier.sql
--
-- Retire the corrupted October 2026 Konga scan rows for
-- NG / plumb-pipe-waste priced at 2,200,000 NGN (~144x the
-- adjacent drainage pipe price of 15,250 NGN). No prior
-- valid price existed, so rows are deactivated (kept for
-- audit) with an explicit estimation_price_history entry
-- until the scanner observes a clean retail price.
-- =========================================================

do $$
declare
  v_row record;
  v_retired integer := 0;
begin
  for v_row in
    select p.id, p.ref_id, p.price, p.currency
      from public.estimation_prices p
      join public.estimation_materials m on m.id = p.ref_id
     where m.slug = 'plumb-pipe-waste'
       and p.market = 'NG'
       and p.price_type = 'material'
       and p.is_active = true
       and p.origin = 'scan'
       and p.price >= 500000
  loop
    update public.estimation_prices
       set is_active = false,
           updated_at = now(),
           notes = coalesce(notes, '') || ' [RETIRED 2027-01-02: corrupted outlier price from Oct 2026 Konga scan.]'
     where id = v_row.id;

    insert into public.estimation_price_history (
      price_type,
      ref_id,
      old_price,
      new_price,
      currency,
      changed_by,
      change_reason
    ) values (
      'material',
      v_row.ref_id,
      v_row.price,
      0,
      v_row.currency,
      null,
      'retired_outlier: corrupted 2,200,000 NGN Konga scan deactivated pending next valid price scan'
    );

    v_retired := v_retired + 1;
  end loop;
  raise notice 'retired corrupted plumb-pipe-waste rows: %', v_retired;
end $$;
