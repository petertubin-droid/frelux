-- Ethiopia is visible and active but has no priced rows at all.
--
-- A visitor who switches to ET gets a market the site presents as supported and
-- no figures behind it. Until the price book carries verified Ethiopian rates,
-- the honest state is coming_soon: the market stays in the catalogue, keeps its
-- units and language, and is not offered as a place to price work.
--
-- Nothing is invented here: no rates are copied from another country, and no
-- inheritance is set, because an Ethiopian price is not a Kenyan one.

update public.market_profiles
   set status = 'coming_soon',
       admin_notes = coalesce(admin_notes, '') ||
         case when coalesce(admin_notes, '') = '' then '' else E'\n' end ||
         'Marked coming_soon 2026-12-06 by the correctness audit: no active rows in estimation_prices for ET.'
 where country_code = 'ET'
   and not exists (
     select 1 from public.estimation_prices e
      where e.market = 'ET' and e.is_active
   );
