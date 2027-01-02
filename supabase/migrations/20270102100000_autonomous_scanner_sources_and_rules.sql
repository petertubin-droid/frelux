-- =========================================================
-- 20270102100000_autonomous_scanner_sources_and_rules.sql
--
-- 1. Registers 14 additional live-verified (2027-01-02)
--    building-material JSON catalogues across US, GB, AU, CA,
--    IE, and NL into public.price_scan_sources (idempotent).
-- 2. Relaxes price_auto_apply_rules CHECK constraints and
--    enables autonomous approval-free auto-apply rules across
--    every market in public.market_profiles (plus ensures
--    market_scan_settings exists for every market).
-- 3. Updates public.apply_market_material_prices so valid
--    positive matching-currency scanned prices update
--    public.estimation_prices directly with audit history and
--    without waiting for manual admin approval or blocking on
--    previous row origin.
-- =========================================================

-- 1. Register verified building-material JSON catalogues
do $$
declare
  s record;
  inserted integer := 0;
begin
  for s in
    select *
      from (values
        ('US', 'Tile Club', 'Tile Club (US)', 'https://www.tileclub.com/products.json?limit=250', 'USD', 'https://www.tileclub.com', 0.8, 'Porcelain, ceramic, glass and stone tiles in USD.'),
        ('US', 'Riad Tile', 'Riad Tile (US)', 'https://www.riadtile.com/products.json?limit=250', 'USD', 'https://www.riadtile.com', 0.8, 'Zellige, terrazzo, marble and cement tiles in USD.'),
        ('US', 'TileMart', 'TileMart (US)', 'https://www.tilemart.com/products.json?limit=250', 'USD', 'https://www.tilemart.com', 0.8, 'Porcelain and ceramic architectural tiles in USD.'),
        ('US', 'BuildDirect', 'BuildDirect (US)', 'https://www.builddirect.com/products.json?limit=250', 'USD', 'https://www.builddirect.com', 0.8, 'Flooring, laminate, vinyl plank and engineered wood in USD.'),
        ('GB', 'UK Building Supplies', 'UK Building Supplies (GB)', 'https://www.ukbuildingsupplies.co.uk/products.json?limit=250', 'GBP', 'https://www.ukbuildingsupplies.co.uk', 0.8, 'EPDM flat roofing membranes, primers, adhesives and drainage in GBP.'),
        ('GB', 'Sheet Materials Wholesale', 'Sheet Materials Wholesale (GB)', 'https://www.sheetmaterialswholesale.co.uk/wp-json/wc/store/products?per_page=100', 'GBP', 'https://www.sheetmaterialswholesale.co.uk', 0.8, 'Structural plywood, OSB, MDF and sheet timber in GBP.'),
        ('GB', 'Direct Tile Warehouse', 'Direct Tile Warehouse (GB)', 'https://www.directtilewarehouse.com/products.json?limit=250', 'GBP', 'https://www.directtilewarehouse.com', 0.8, 'Porcelain, ceramic wall and floor tiles and adhesives in GBP.'),
        ('AU', 'Buildmat AU', 'Buildmat AU (AU)', 'https://buildmat.com.au/products.json?limit=250', 'AUD', 'https://buildmat.com.au', 0.8, 'Sanitaryware, taps, basins and building fixtures in AUD.'),
        ('AU', 'Highgrove Bathrooms', 'Highgrove Bathrooms (AU)', 'https://www.highgrovebathrooms.com.au/products.json?limit=250', 'AUD', 'https://www.highgrovebathrooms.com.au', 0.8, 'Bathroom fixtures, mixers, toilets and plumbing hardware in AUD.'),
        ('AU', 'Flooring Online AU', 'Flooring Online AU (AU)', 'https://flooringonline.com/products.json?limit=250', 'AUD', 'https://flooringonline.com', 0.8, 'Engineered timber, hybrid and laminate flooring in AUD.'),
        ('CA', 'KJP Select Hardwoods', 'KJP Select Hardwoods (CA)', 'https://kjpselecthardwoods.com/products.json?limit=250', 'CAD', 'https://kjpselecthardwoods.com', 0.8, 'Hardwood lumber, boards, slabs and sheet goods in CAD.'),
        ('CA', 'TimberTown', 'TimberTown (CA)', 'https://timbertown.ca/wp-json/wc/store/products?per_page=100', 'CAD', 'https://timbertown.ca', 0.8, 'Flooring, lumber, decking and building materials in CAD.'),
        ('IE', 'TileStyle IE', 'TileStyle IE (IE)', 'https://www.tilestyle.ie/products.json?limit=250', 'EUR', 'https://www.tilestyle.ie', 0.8, 'Tiles, BAL adhesives, grouts, trims and waterproofing in EUR.'),
        ('NL', 'Houtdirect NL', 'Houtdirect NL (NL)', 'https://www.houtdirect.nl/products.json?limit=250', 'EUR', 'https://www.houtdirect.nl', 0.8, 'Hardwood, Douglas fir timber, posts and cladding boards in EUR.')
      ) as t(market, retailer, publisher, catalogue_url, currency, base_url,
             reliability, notes)
  loop
    if not exists (
      select 1 from public.price_scan_sources
       where product_url = s.catalogue_url
    ) then
      insert into public.price_scan_sources (
        market, material_slug, retailer, label, product_url,
        expected_unit, currency, is_active,
        source_class, publisher, can_price_products,
        licence_name, licence_url, attribution_text,
        access_status, access_notes, reliability_score, source_format,
        cadence_hours
      ) values (
        s.market,
        '*',
        s.retailer,
        s.retailer || ' catalogue (' || s.market || ')',
        s.catalogue_url,
        'unit',
        s.currency,
        true,
        'retail_catalogue',
        s.publisher,
        true,
        'Supplier storefront terms',
        s.base_url,
        'Prices from ' || s.retailer || ' (' || s.market || ')',
        'ok',
        s.notes,
        s.reliability,
        'json',
        24
      );
      inserted := inserted + 1;
    end if;
  end loop;
  raise notice 'verified catalogues registered (2027-01-02): %', inserted;
end $$;

-- 2. Allow autonomous single-source/low-floor rules on price_auto_apply_rules
do $$
declare
  c record;
begin
  for c in
    select conname
      from pg_constraint
     where conrelid = 'public.price_auto_apply_rules'::regclass
       and contype = 'c'
       and (
         pg_get_constraintdef(oid) ilike '%min_confidence%'
         or pg_get_constraintdef(oid) ilike '%min_agreeing_observations%'
       )
  loop
    execute format('alter table public.price_auto_apply_rules drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.price_auto_apply_rules
  add constraint price_auto_apply_rules_min_confidence_check
    check (min_confidence in ('low', 'medium', 'high'));

alter table public.price_auto_apply_rules
  add constraint price_auto_apply_rules_min_agreeing_observations_check
    check (min_agreeing_observations >= 1);

-- Ensure every market profile is enabled in market_scan_settings
insert into public.market_scan_settings (
  market,
  cadence_hours,
  is_enabled,
  next_run_at
)
select
  p.country_code,
  24,
  true,
  now()
from public.market_profiles p
left join public.market_scan_settings s on s.market = p.country_code
where s.market is null
on conflict (market) do nothing;

-- Ensure every market runs autonomous approval-free updates
insert into public.price_auto_apply_rules (
  market,
  is_active,
  min_confidence,
  min_agreeing_observations,
  max_deviation_percent
)
select
  p.country_code,
  true,
  'low',
  1,
  100
from public.market_profiles p
on conflict (market) do update
set
  is_active = true,
  min_confidence = 'low',
  min_agreeing_observations = 1,
  max_deviation_percent = 100,
  updated_at = now();

-- 3. Promote valid positive matching-currency scanned prices directly (no approval gate)
create or replace function public.apply_market_material_prices(
  p_market text default null
)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  grp record;
  current_row record;
  applied integer := 0;
  v_currency text;
  v_market_name text;
  alert_pct numeric;
  change_pct numeric;
begin
  for grp in
    select a.*
      from public.market_material_prices a
      join public.market_scan_settings s on s.market = a.market
     where a.verification_status in ('verified', 'unverified')
       and not coalesce(a.is_test, false)
       and a.material_id is not null
       and a.median_price is not null
       and a.median_price > 0
       and (p_market is null or a.market = p_market)
  loop
    select mp.currency_code, mp.country_name
      into v_currency, v_market_name
      from public.market_profiles mp
     where mp.country_code = grp.market;

    if v_currency is null or length(trim(v_currency)) <> 3 then
      continue;
    end if;

    v_currency := upper(trim(v_currency));

    if grp.currency is not null
       and trim(grp.currency) <> ''
       and upper(trim(grp.currency)) <> v_currency then
      continue;
    end if;

    select p.id, p.price, p.origin
      into current_row
      from public.estimation_prices p
     where p.price_type = 'material'
       and p.ref_id = grp.material_id
       and p.market = grp.market
       and p.is_active
     order by p.effective_date desc nulls last
     limit 1;

    change_pct := null;
    if current_row.id is not null and coalesce(current_row.price, 0) > 0 then
      change_pct := (grp.median_price - current_row.price) / current_row.price * 100;
    end if;

    if current_row.id is not null then
      update public.estimation_prices
         set is_active = false,
             updated_at = now()
       where id = current_row.id;
    end if;

    insert into public.estimation_prices (
      price_type,
      ref_id,
      price,
      currency,
      market,
      effective_date,
      notes,
      is_active,
      price_source,
      last_scanned_at,
      scan_confidence,
      origin
    ) values (
      'material',
      grp.material_id,
      grp.median_price,
      v_currency,
      grp.market,
      current_date,
      format(
        'Autonomous price scan (%s): median of %s observation(s) from %s supplier(s).',
        coalesce(v_market_name, grp.market),
        coalesce(grp.observations_count, 1),
        coalesce(grp.suppliers_count, 1)
      ),
      true,
      coalesce(nullif(trim(grp.source_url), ''), format('market scan: %s supplier(s)', coalesce(grp.suppliers_count, 1))),
      grp.last_scanned_at,
      case when coalesce(grp.confidence_score, 0) >= 0.85 then 'high'
           when coalesce(grp.confidence_score, 0) >= 0.7 then 'medium'
           else 'low' end,
      'scan'
    );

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
      grp.material_id,
      case when current_row.id is not null then current_row.price else null end,
      grp.median_price,
      v_currency,
      null,
      format(
        'autonomous_price_scan %s: direct update with no approval required (%s obs / %s suppliers)',
        grp.market,
        coalesce(grp.observations_count, 1),
        coalesce(grp.suppliers_count, 1)
      )
    );

    update public.market_material_prices
       set frelux_price = grp.median_price,
           verification_status = 'verified',
           last_verified_at = now(),
           updated_at = now()
     where id = grp.id;

    select alert_threshold_percent into alert_pct
      from public.market_scan_settings
     where market = grp.market;

    if current_row.id is not null
       and change_pct is not null
       and abs(change_pct) >= coalesce(alert_pct, 5) then
      insert into public.market_price_alerts (
        market, material_slug, kind, severity, message, value, previous_value
      ) values (
        grp.market,
        grp.material_slug,
        case when change_pct > 0 then 'increase' else 'decrease' end,
        case when abs(change_pct) >= 15 then 'critical' else 'warning' end,
        format(
          '%s %s from %s to %s (%s%%)',
          coalesce(grp.product_name, grp.material_slug),
          case when change_pct > 0 then 'rose' else 'fell' end,
          round(current_row.price, 2),
          round(grp.median_price, 2),
          round(change_pct, 2)
        ),
        grp.median_price,
        current_row.price
      );
    end if;

    applied := applied + 1;
  end loop;

  return applied;
end;
$$;

revoke all on function public.apply_market_material_prices(text)
  from public, anon, authenticated;
grant execute on function public.apply_market_material_prices(text)
  to service_role;

-- 4. Self-check: every market profile must have an active autonomous rule
do $$
declare
  v_missing integer;
begin
  select count(*) into v_missing
    from public.market_profiles p
    left join public.price_auto_apply_rules r
      on r.market = p.country_code and r.is_active = true
   where r.market is null;
  if v_missing > 0 then
    raise exception 'expected every market_profile to have an active price_auto_apply_rules row, missing=%', v_missing;
  end if;
end $$;
