-- 20261223090000_diaspora_evidence_participant_write.sql
-- The Diaspora project workspace now has an evidence upload control. Until now
-- only the contractor_projects owner could insert into project_attachments
-- ("Users can CRUD own attachments"), so a site manager, contractor or
-- inspector filing a site photo was refused, although the role matrix
-- (upload_photos) and the private storage bucket both allow it.
--
-- Adds, for tracker participants only:
--   * insert: any active member files evidence as themselves; receipts only
--     the owner or a contractor (upload_invoice);
--   * update (soft delete): the person who added a file, or the owner.
-- Reads stay as they are (attachments_participant_read). Nothing is dropped.
--
-- ROLLBACK: supabase/migrations/rollback/20261223090000_diaspora_evidence_participant_write_rollback.sql

drop policy if exists attachments_participant_insert on public.project_attachments;
create policy attachments_participant_insert on public.project_attachments
  for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.is_project_member(project_id)
    and (
      kind <> 'receipt'
      or public.is_project_member(project_id, array['owner', 'contractor'])
    )
    and public_url is null
  );

drop policy if exists attachments_participant_soft_delete on public.project_attachments;
create policy attachments_participant_soft_delete on public.project_attachments
  for update to authenticated
  using (
    deleted_at is null
    and public.is_project_member(project_id)
    and (uploaded_by = auth.uid() or public.is_project_owner(project_id))
  )
  with check (
    public.is_project_member(project_id)
    and (uploaded_by = auth.uid() or public.is_project_owner(project_id))
  );
