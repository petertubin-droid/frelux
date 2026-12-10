-- Rollback for admin-published building plan presets.
--
-- Drops the policies on the drawings bucket and the table. The bucket itself is
-- left in place so uploaded drawings are not destroyed by a rollback; remove it
-- by hand once its files are no longer needed.
drop policy if exists "plan_presets_public_read" on storage.objects;
drop policy if exists "plan_presets_admin_insert" on storage.objects;
drop policy if exists "plan_presets_admin_update" on storage.objects;
drop policy if exists "plan_presets_admin_delete" on storage.objects;
drop trigger if exists building_plan_presets_touch on public.building_plan_presets;
drop function if exists public.building_plan_presets_touch();
drop table if exists public.building_plan_presets;
