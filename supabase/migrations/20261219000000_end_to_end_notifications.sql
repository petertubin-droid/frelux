-- =========================================================
-- End-to-end notifications: category prefs, persistent
-- user_notifications inbox, realtime sync, and Pro Connect
-- DB-atomic inbox trigger.
--
-- Idempotent and safe to re-run.
-- =========================================================

-- 1) Extend notification_preferences with category toggles
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS price_update_notify BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_release_notify BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS workflow_notify BOOLEAN NOT NULL DEFAULT true;

GRANT SELECT, INSERT, UPDATE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

-- 2) Persistent per-user notification inbox for offline-to-online sync
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'system'
    CHECK (category IN ('estimate', 'message', 'marketplace', 'account', 'system')),
  dedupe_key TEXT,
  title TEXT NOT NULL,
  body TEXT,
  href TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Non-partial unique index so PostgREST onConflict="user_id,dedupe_key" works cleanly
-- (NULL dedupe_key values remain distinct in Postgres).
DROP INDEX IF EXISTS public.user_notifications_user_dedupe_uidx;
CREATE UNIQUE INDEX IF NOT EXISTS user_notifications_user_dedupe_key
  ON public.user_notifications (user_id, dedupe_key);

CREATE INDEX IF NOT EXISTS user_notifications_user_created_idx
  ON public.user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_notifications_user_unread_idx
  ON public.user_notifications (user_id)
  WHERE read_at IS NULL;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own notifications" ON public.user_notifications;
CREATE POLICY "Users read own notifications"
  ON public.user_notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own notifications" ON public.user_notifications;
CREATE POLICY "Users update own notifications"
  ON public.user_notifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own notifications" ON public.user_notifications;
CREATE POLICY "Users delete own notifications"
  ON public.user_notifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, UPDATE, DELETE ON public.user_notifications TO authenticated;
GRANT ALL ON public.user_notifications TO service_role;

-- 3) Add user_notifications to supabase_realtime publication (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'user_notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
    END IF;
  END IF;
END;
$$;

-- 4) Pin SECURITY DEFINER helper search_paths from phase27 and restrict to service_role
ALTER FUNCTION public.get_user_push_subscriptions(UUID)
  SET search_path = public, pg_temp;
ALTER FUNCTION public.get_message_recipient_subscriptions(UUID)
  SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.get_user_push_subscriptions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_push_subscriptions(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.get_message_recipient_subscriptions(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_message_recipient_subscriptions(UUID) TO service_role;

-- 5) DB-atomic Pro Connect inbox entry on every new message so recipients
--    never miss a message even if the sender closes their browser before
--    the push edge function finishes.
CREATE OR REPLACE FUNCTION public.notify_recipient_on_pro_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_customer_id UUID;
  v_pro_user_id UUID;
  v_pro_name TEXT;
  v_recipient_id UUID;
  v_sender_name TEXT;
  v_preview TEXT;
BEGIN
  SELECT c.customer_id, pp.user_id, pp.display_name
    INTO v_customer_id, v_pro_user_id, v_pro_name
  FROM public.pro_conversations c
  LEFT JOIN public.pro_profiles pp ON pp.id = c.professional_id
  WHERE c.id = NEW.conversation_id;

  IF v_customer_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.sender_id = v_customer_id THEN
    v_recipient_id := v_pro_user_id;
    SELECT NULLIF(TRIM(full_name), '')
      INTO v_sender_name
    FROM public.profiles
    WHERE id = NEW.sender_id;
    v_sender_name := COALESCE(v_sender_name, 'A customer');
  ELSE
    v_recipient_id := v_customer_id;
    v_sender_name := COALESCE(NULLIF(TRIM(v_pro_name), ''), 'A professional');
  END IF;

  IF v_recipient_id IS NULL OR v_recipient_id = NEW.sender_id THEN
    RETURN NEW;
  END IF;

  v_preview := LEFT(REGEXP_REPLACE(COALESCE(NEW.body, ''), '\s+', ' ', 'g'), 140);
  IF v_preview = '' THEN
    v_preview := 'Sent an attachment';
  END IF;

  INSERT INTO public.user_notifications (
    user_id,
    category,
    dedupe_key,
    title,
    body,
    href
  ) VALUES (
    v_recipient_id,
    'message',
    'pro-msg:' || NEW.id::text,
    'New message from ' || v_sender_name,
    v_preview,
    '/messages/' || NEW.conversation_id::text
  )
  ON CONFLICT (user_id, dedupe_key) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_recipient_on_pro_message ON public.pro_messages;
CREATE TRIGGER trg_notify_recipient_on_pro_message
  AFTER INSERT ON public.pro_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_recipient_on_pro_message();
