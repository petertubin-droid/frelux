-- Pro Connect portfolio photos: harden the public "pro-portfolio" bucket.
--
-- Before: any signed-in account could upload any file type of any size into
-- any folder of this public bucket (e.g. an HTML or SVG file served from the
-- storage domain, or a file in another professional's folder).
-- After: images only, at most 10 MB, and only into the folder of a Pro
-- Connect profile the uploader owns (the dashboard uploads to
-- "<profile id>/<file>"). Reading stays public: these photos appear on
-- public profiles and in search results.

update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','image/gif']
 where id = 'pro-portfolio';

create or replace function public.owns_pro_profile_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.pro_profiles
     where id::text = p_folder
       and user_id = auth.uid()
  );
$$;
revoke all on function public.owns_pro_profile_folder(text) from public, anon;
grant execute on function public.owns_pro_profile_folder(text) to authenticated;

drop policy if exists upload_pro_portfolio_images on storage.objects;
create policy upload_pro_portfolio_images on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pro-portfolio'
    and public.owns_pro_profile_folder((storage.foldername(name))[1])
  );
