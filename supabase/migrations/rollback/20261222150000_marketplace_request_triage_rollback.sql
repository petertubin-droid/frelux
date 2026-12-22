-- Rollback for 20261222150000_marketplace_request_triage.sql: back to the
-- access model of 20261112092000 + 20261112094000. Drops the staff notes.
DROP TRIGGER IF EXISTS concierge_requests_triage_stamp ON public.marketplace_concierge_requests;
DROP TRIGGER IF EXISTS artisan_nominations_triage_stamp ON public.marketplace_artisan_nominations;
DROP FUNCTION IF EXISTS public.marketplace_triage_stamp();

GRANT INSERT ON public.marketplace_concierge_requests TO anon, authenticated;
GRANT INSERT ON public.marketplace_artisan_nominations TO anon, authenticated;
GRANT UPDATE ON public.marketplace_concierge_requests TO authenticated;
GRANT UPDATE ON public.marketplace_artisan_nominations TO authenticated;

DROP POLICY IF EXISTS concierge_requests_insert ON public.marketplace_concierge_requests;
CREATE POLICY concierge_requests_insert ON public.marketplace_concierge_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (created_by IS NULL OR created_by = auth.uid());
DROP POLICY IF EXISTS artisan_nominations_insert ON public.marketplace_artisan_nominations;
CREATE POLICY artisan_nominations_insert ON public.marketplace_artisan_nominations
  FOR INSERT TO anon, authenticated
  WITH CHECK (created_by IS NULL OR created_by = auth.uid());

DROP POLICY IF EXISTS concierge_requests_admin_update ON public.marketplace_concierge_requests;
CREATE POLICY concierge_requests_admin_update ON public.marketplace_concierge_requests
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (true);
DROP POLICY IF EXISTS artisan_nominations_admin_update ON public.marketplace_artisan_nominations;
CREATE POLICY artisan_nominations_admin_update ON public.marketplace_artisan_nominations
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (true);

DROP INDEX IF EXISTS public.idx_concierge_requests_status_created;
DROP INDEX IF EXISTS public.idx_artisan_nominations_status_created;
ALTER TABLE public.marketplace_concierge_requests
  DROP CONSTRAINT IF EXISTS concierge_requests_staff_note_length,
  DROP COLUMN IF EXISTS staff_note,
  DROP COLUMN IF EXISTS reviewed_by,
  DROP COLUMN IF EXISTS reviewed_at;
ALTER TABLE public.marketplace_artisan_nominations
  DROP CONSTRAINT IF EXISTS artisan_nominations_staff_note_length,
  DROP COLUMN IF EXISTS staff_note,
  DROP COLUMN IF EXISTS reviewed_by,
  DROP COLUMN IF EXISTS reviewed_at;
