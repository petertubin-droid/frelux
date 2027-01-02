-- Rollback for 20270102180000_pro_profiles_private_columns_lockdown.
-- Only the e-mail reveal is reverted. The column lockdown is deliberately NOT
-- reverted: granting NIN, private phone and OTP mobile numbers back to the
-- public API would re-open a privacy leak.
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
  select p.email into v_email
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
grant execute on function public.get_pro_public_email(text) to anon, authenticated;
