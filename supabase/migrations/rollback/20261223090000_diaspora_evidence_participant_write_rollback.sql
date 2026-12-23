-- Rollback for 20261223090000_diaspora_evidence_participant_write.sql.
-- Removes only the two participant policies; no evidence rows are touched.
drop policy if exists attachments_participant_soft_delete on public.project_attachments;
drop policy if exists attachments_participant_insert on public.project_attachments;
