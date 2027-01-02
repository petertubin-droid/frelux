-- Pro Connect privacy lockdown.
--
-- The browser roles had drifted back to a table-wide SELECT on pro_profiles
-- (anon) and column grants that included nin_number and mobile_number
-- (authenticated). Anyone holding the public API key could therefore read
-- every listed professional's NIN, private contact number and OTP mobile
-- number straight from the REST API, which the public profile pages and the
-- search-engine feeds were careful never to show.
--
-- This restores the rule the 20261112150000 migration was written for:
-- browser roles may read the public profile columns only. The private
-- columns stay reachable through SECURITY DEFINER functions that check who is
-- asking (the owner, an admin, or a client with funded escrow for the phone).
--
-- The published e-mail address (contact_email_public) is now revealed to
-- signed-in visitors only, so scrapers without an account cannot harvest it.
do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'pro_profiles'
    and column_name not in ('contact_phone', 'phone_number', 'nin_number', 'mobile_number');

  revoke select on public.pro_profiles from anon, authenticated;
  execute format('grant select (%s) on public.pro_profiles to anon, authenticated', cols);
end $$;

create or replace function public.get_pro_public_email(p_slug text)
returns text
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_email text;
begin
  -- Signed-out visitors (and crawlers) never receive an address.
  if auth.uid() is null then
    return null;
  end if;

  select p.email
    into v_email
  from public.pro_profiles pp
  join public.profiles p on p.id = pp.user_id
  where pp.slug = p_slug
    and pp.is_listed = true
    and pp.contact_email_public = true
    and p.email is not null
    and p.email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  limit 1;

  return v_email;
end
$function$;

revoke all on function public.get_pro_public_email(text) from public, anon;
grant execute on function public.get_pro_public_email(text) to authenticated;
