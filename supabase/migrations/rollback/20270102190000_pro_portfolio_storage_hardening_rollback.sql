-- Restores the previous (unrestricted) upload rule and bucket limits.
drop policy if exists upload_pro_portfolio_images on storage.objects;
create policy upload_pro_portfolio_images on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pro-portfolio');
update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'pro-portfolio';
drop function if exists public.owns_pro_profile_folder(text);
