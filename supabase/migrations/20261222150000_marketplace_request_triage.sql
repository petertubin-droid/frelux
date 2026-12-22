-- =========================================================
-- Admin > Marketplace Requests: staff triage of Pro Connect
-- match requests and artisan nominations.
--
-- Until now these rows could only be read in the database.
-- This adds what the triage screen needs and closes three gaps
-- in the original access model:
--
-- 1. staff_note / reviewed_by / reviewed_at: a private note and
--    who last changed the row and when. reviewed_* and
--    updated_at are stamped by a trigger, never by the browser.
-- 2. UPDATE was granted on every column with WITH CHECK (true),
--    so an admin session could rewrite the visitor's own name,
--    email or budget. Only the status and the note may change.
-- 3. The public form could insert a row already marked
--    'matched' or 'cleared_for_escrow', or carrying a staff
--    note. New rows must start as 'received' / 'pending_kyc'
--    and the triage columns are not insertable.
-- =========================================================

ALTER TABLE public.marketplace_concierge_requests
  ADD COLUMN IF NOT EXISTS staff_note text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE public.marketplace_artisan_nominations
  ADD COLUMN IF NOT EXISTS staff_note text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE public.marketplace_concierge_requests
  DROP CONSTRAINT IF EXISTS concierge_requests_staff_note_length;
ALTER TABLE public.marketplace_concierge_requests
  ADD CONSTRAINT concierge_requests_staff_note_length
  CHECK (staff_note IS NULL OR char_length(staff_note) <= 4000);

ALTER TABLE public.marketplace_artisan_nominations
  DROP CONSTRAINT IF EXISTS artisan_nominations_staff_note_length;
ALTER TABLE public.marketplace_artisan_nominations
  ADD CONSTRAINT artisan_nominations_staff_note_length
  CHECK (staff_note IS NULL OR char_length(staff_note) <= 4000);

CREATE INDEX IF NOT EXISTS idx_concierge_requests_status_created
  ON public.marketplace_concierge_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_artisan_nominations_status_created
  ON public.marketplace_artisan_nominations (verification_status, created_at DESC);

-- Who changed it and when: set on the server, whatever the client sends.
CREATE OR REPLACE FUNCTION public.marketplace_triage_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.reviewed_at := now();
  NEW.reviewed_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS concierge_requests_triage_stamp ON public.marketplace_concierge_requests;
CREATE TRIGGER concierge_requests_triage_stamp
  BEFORE UPDATE ON public.marketplace_concierge_requests
  FOR EACH ROW EXECUTE FUNCTION public.marketplace_triage_stamp();

DROP TRIGGER IF EXISTS artisan_nominations_triage_stamp ON public.marketplace_artisan_nominations;
CREATE TRIGGER artisan_nominations_triage_stamp
  BEFORE UPDATE ON public.marketplace_artisan_nominations
  FOR EACH ROW EXECUTE FUNCTION public.marketplace_triage_stamp();

-- Staff may change the status and the note, nothing the visitor typed.
DROP POLICY IF EXISTS concierge_requests_admin_update ON public.marketplace_concierge_requests;
CREATE POLICY concierge_requests_admin_update ON public.marketplace_concierge_requests
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS artisan_nominations_admin_update ON public.marketplace_artisan_nominations;
CREATE POLICY artisan_nominations_admin_update ON public.marketplace_artisan_nominations
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

REVOKE UPDATE ON public.marketplace_concierge_requests FROM authenticated;
GRANT UPDATE (status, staff_note) ON public.marketplace_concierge_requests TO authenticated;
REVOKE UPDATE ON public.marketplace_artisan_nominations FROM authenticated;
GRANT UPDATE (verification_status, staff_note) ON public.marketplace_artisan_nominations TO authenticated;

-- New submissions start at the first status and carry no staff fields.
DROP POLICY IF EXISTS concierge_requests_insert ON public.marketplace_concierge_requests;
CREATE POLICY concierge_requests_insert ON public.marketplace_concierge_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (created_by IS NULL OR created_by = auth.uid())
    AND status = 'received'
  );

DROP POLICY IF EXISTS artisan_nominations_insert ON public.marketplace_artisan_nominations;
CREATE POLICY artisan_nominations_insert ON public.marketplace_artisan_nominations
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (created_by IS NULL OR created_by = auth.uid())
    AND verification_status = 'pending_kyc'
  );

REVOKE INSERT ON public.marketplace_concierge_requests FROM anon, authenticated;
GRANT INSERT (
  local_ref, client_name, client_email, territory_name, country_code,
  trade_needed, project_budget_estimate, escrow_required, status, created_by
) ON public.marketplace_concierge_requests TO anon, authenticated;

REVOKE INSERT ON public.marketplace_artisan_nominations FROM anon, authenticated;
GRANT INSERT (
  local_ref, client_email, artisan_name, artisan_phone, artisan_trade,
  location_city, escrow_contract_ref, verification_status, created_by
) ON public.marketplace_artisan_nominations TO anon, authenticated;
