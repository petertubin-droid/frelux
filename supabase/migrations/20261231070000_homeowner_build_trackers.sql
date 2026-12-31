-- =========================================================
-- FRELUX: TRACK MY BUILD, FOR HOMEOWNERS
--
-- A homeowner's build ledger: the budget they started with (their FRELUX
-- estimate or a contractor's quote), the money they set aside, and every
-- payment made on site, with its receipt.
--
-- 1. build_trackers holds one row per build. The ledger is one JSON document
--    (stages, funding, expenses) so a tracker started on a phone without an
--    account moves into the account whole, exactly as it was. The client
--    validates the document on read (parseTracker), so a bad row can never
--    render as figures.
--
-- 2. build-receipts is a private bucket. Path layout is
--    <user id>/<tracker id>/<uuid>.<ext>. The policies prove the first folder
--    is the caller's own id, so no owner can read, write or delete another's
--    receipts, even with a guessed path. Links are signed and short-lived.
-- =========================================================

CREATE TABLE IF NOT EXISTS public.build_trackers (
  id          text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  doc         jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT build_trackers_doc_size CHECK (pg_column_size(doc) < 2000000)
);

CREATE INDEX IF NOT EXISTS build_trackers_user_idx
  ON public.build_trackers (user_id, updated_at DESC);

ALTER TABLE public.build_trackers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS build_trackers_select_own ON public.build_trackers;
CREATE POLICY build_trackers_select_own ON public.build_trackers
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS build_trackers_insert_own ON public.build_trackers;
CREATE POLICY build_trackers_insert_own ON public.build_trackers
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS build_trackers_update_own ON public.build_trackers;
CREATE POLICY build_trackers_update_own ON public.build_trackers
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS build_trackers_delete_own ON public.build_trackers;
CREATE POLICY build_trackers_delete_own ON public.build_trackers
  FOR DELETE TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.build_trackers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.build_trackers TO authenticated;

DROP TRIGGER IF EXISTS build_trackers_set_updated_at ON public.build_trackers;
CREATE TRIGGER build_trackers_set_updated_at
  BEFORE UPDATE ON public.build_trackers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- receipts ----------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'build-receipts', 'build-receipts', false, 8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS build_receipts_read ON storage.objects;
CREATE POLICY build_receipts_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'build-receipts'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS build_receipts_write ON storage.objects;
CREATE POLICY build_receipts_write
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'build-receipts'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS build_receipts_delete ON storage.objects;
CREATE POLICY build_receipts_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'build-receipts'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );
