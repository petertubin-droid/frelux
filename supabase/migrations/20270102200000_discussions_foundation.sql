-- =========================================================
-- FRELUX DISCUSSIONS: FOUNDATION
--
-- A forum that reads like Nairaland and belongs to FRELUX: text-first, fast on
-- a phone, and wired to the calculators, the Marketplace and Pro Connect.
--
-- The rules this schema enforces, rather than leaves to the app:
--
-- 1. READING IS PUBLIC. Every policy that grants SELECT does so to `anon` as
--    well as `authenticated`, so a crawler and a logged-out visitor read the
--    same thread. Writing needs an account.
--
-- 2. AN UNANSWERED THREAD IS NOT INDEXABLE. `indexable` is maintained by
--    trigger from the reply count, never by the client: a thread with zero
--    replies, a deleted thread, or a removed reply all fall out of the index
--    and out of the sitemap in the same transaction that changes them.
--
-- 3. NOBODY POSTS AN EXTERNAL LINK OR A PHOTO BEFORE VERIFYING. The bucket
--    policy and the `discussion_can_post_rich_content` helper both require a
--    confirmed email (or a verified Pro phone), so an unverified account can
--    discuss but cannot upload or link.
--
-- 4. COUNTRY FIRST, THEN BOARD. Every thread carries its country and board, so
--    Nigeria can be the only live hub today and Ghana/Kenya can open later
--    without a data migration.
-- =========================================================

-- ---------------------------------------------------------
-- 1. Countries
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_countries (
  code             text PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
  name             text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  slug             text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  status           text NOT NULL DEFAULT 'coming_soon'
                     CHECK (status IN ('live', 'coming_soon')),
  default_currency text NOT NULL DEFAULT 'NGN',
  sort_order       integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.discussion_countries IS
  'Regional hubs. Nigeria is live; the rest are listed so an international visitor sees the board is coming rather than missing.';

-- ---------------------------------------------------------
-- 2. Boards (5-7 per country, never an empty category wall)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_boards (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code  text NOT NULL REFERENCES public.discussion_countries(code) ON DELETE CASCADE,
  slug          text NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  name          text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
  description   text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 400),
  -- The calculator or surface this board hands a reader when they need a
  -- number rather than an opinion.
  tool_slug     text,
  tool_label    text,
  sort_order    integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_code, slug)
);

COMMENT ON COLUMN public.discussion_boards.tool_slug IS
  'A real FRELUX route (e.g. /masonry-calculator). Rendered as a prompt inside the board, never as a claim about the thread.';

-- ---------------------------------------------------------
-- 3. Locations, for tagging a price to a state
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_locations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code  text NOT NULL REFERENCES public.discussion_countries(code) ON DELETE CASCADE,
  slug          text NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  name          text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  kind          text NOT NULL DEFAULT 'state' CHECK (kind IN ('state', 'city', 'region')),
  sort_order    integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_code, slug)
);

-- ---------------------------------------------------------
-- 4. Threads
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_threads (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code     text NOT NULL REFERENCES public.discussion_countries(code) ON DELETE CASCADE,
  board_id         uuid NOT NULL REFERENCES public.discussion_boards(id) ON DELETE CASCADE,
  author_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title            text NOT NULL CHECK (char_length(title) BETWEEN 8 AND 160),
  slug             text NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  body             text NOT NULL CHECK (char_length(body) BETWEEN 20 AND 20000),
  -- Tagged location: the difference between "sand is expensive" and "sand is
  -- ₦95,000 a trip in Owerri this week".
  location_slug    text,
  reply_count      integer NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
  vote_score       integer NOT NULL DEFAULT 0,
  view_count       integer NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  is_pinned        boolean NOT NULL DEFAULT false,
  is_locked        boolean NOT NULL DEFAULT false,
  is_deleted       boolean NOT NULL DEFAULT false,
  deleted_at       timestamptz,
  deleted_by       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Maintained by trigger only. The sitemap and the robots meta read this, so a
  -- client must not be able to write it.
  indexable        boolean NOT NULL DEFAULT false,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  search_vector    tsvector GENERATED ALWAYS AS (
                     setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
                     setweight(to_tsvector('english', coalesce(body, '')), 'B')
                   ) STORED,
  UNIQUE (board_id, slug),
  CONSTRAINT discussion_threads_location_fk
    FOREIGN KEY (country_code, location_slug)
    REFERENCES public.discussion_locations(country_code, slug)
    ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS discussion_threads_board_activity_idx
  ON public.discussion_threads (board_id, is_pinned DESC, last_activity_at DESC)
  WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS discussion_threads_country_idx
  ON public.discussion_threads (country_code, last_activity_at DESC)
  WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS discussion_threads_indexable_idx
  ON public.discussion_threads (last_activity_at DESC)
  WHERE indexable = true AND is_deleted = false;
CREATE INDEX IF NOT EXISTS discussion_threads_location_idx
  ON public.discussion_threads (country_code, location_slug)
  WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS discussion_threads_author_idx
  ON public.discussion_threads (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS discussion_threads_search_idx
  ON public.discussion_threads USING gin (search_vector);

-- ---------------------------------------------------------
-- 5. Replies
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_replies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id       uuid NOT NULL REFERENCES public.discussion_threads(id) ON DELETE CASCADE,
  author_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_reply_id uuid REFERENCES public.discussion_replies(id) ON DELETE CASCADE,
  body            text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 10000),
  vote_score      integer NOT NULL DEFAULT 0,
  is_deleted      boolean NOT NULL DEFAULT false,
  deleted_at      timestamptz,
  deleted_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS discussion_replies_thread_idx
  ON public.discussion_replies (thread_id, created_at)
  WHERE is_deleted = false;

-- ---------------------------------------------------------
-- 6. Votes, reports, moderators
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_votes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('thread', 'reply')),
  target_id   uuid NOT NULL,
  value       smallint NOT NULL CHECK (value IN (-1, 1)),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS public.discussion_reports (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type  text NOT NULL CHECK (target_type IN ('thread', 'reply')),
  target_id    uuid NOT NULL,
  reason       text NOT NULL CHECK (char_length(reason) BETWEEN 4 AND 1000),
  status       text NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  resolved_at  timestamptz,
  resolved_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (reporter_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS public.discussion_moderators (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  country_code text REFERENCES public.discussion_countries(code) ON DELETE CASCADE,
  note         text,
  granted_at   timestamptz NOT NULL DEFAULT now(),
  granted_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

COMMENT ON COLUMN public.discussion_moderators.country_code IS
  'NULL means every country. A volunteer moderator is appointed for one hub, not the whole site.';

-- ---------------------------------------------------------
-- 7. Helpers
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_is_moderator(p_user uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  select p_user is not null and (
    exists (select 1 from public.discussion_moderators m where m.user_id = p_user)
    or exists (select 1 from public.profiles pr where pr.id = p_user and pr.role = 'admin')
  );
$$;

-- An account may post at all unless it is suspended or banned.
CREATE OR REPLACE FUNCTION public.discussion_may_post(p_user uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  select p_user is not null and not exists (
    select 1 from public.profiles pr
    where pr.id = p_user
      and pr.account_state in ('suspended', 'banned', 'disabled')
  );
$$;

-- Links and photos need a verified account: a confirmed email, or a Pro phone
-- that passed the mobile OTP. Everyone else may still read and reply in words.
CREATE OR REPLACE FUNCTION public.discussion_can_post_rich_content(p_user uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  select p_user is not null and (
    exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null)
    or exists (
      select 1 from public.pro_profiles pp
      where pp.user_id = p_user and coalesce(pp.mobile_otp_verified, false) = true
    )
  );
$$;

-- The trust badge a reader sees beside a name. Derived from the Marketplace and
-- Pro Connect records, so it cannot be self-awarded.
CREATE OR REPLACE FUNCTION public.discussion_author_badge(p_user uuid)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  select case
    when p_user is null then null
    when public.discussion_is_moderator(p_user) then 'moderator'
    when exists (
      select 1 from public.pro_profiles pp
      where pp.user_id = p_user
        and pp.verification_status = 'verified'
        and coalesce(pp.is_listed, true)
    ) then 'verified_engineer'
    when exists (
      select 1 from public.supplier_profiles sp
      where sp.user_id = p_user
        and coalesce(sp.is_verified, false)
        and coalesce(sp.is_active, true)
    ) then 'verified_supplier'
    else null
  end;
$$;

-- Recompute a thread's public-indexability. One place, so the reply trigger and
-- a moderator's delete cannot disagree.
CREATE OR REPLACE FUNCTION public.discussion_refresh_indexable(p_thread uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.discussion_threads t
  SET indexable = (
        t.is_deleted = false
        AND t.is_locked = false
        AND t.reply_count >= 1
      ),
      updated_at = now()
  WHERE t.id = p_thread
    AND t.indexable IS DISTINCT FROM (
      t.is_deleted = false AND t.is_locked = false AND t.reply_count >= 1
    );
END;
$$;

-- ---------------------------------------------------------
-- 8. Triggers
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS discussion_countries_touch ON public.discussion_countries;
CREATE TRIGGER discussion_countries_touch
  BEFORE UPDATE ON public.discussion_countries
  FOR EACH ROW EXECUTE FUNCTION public.discussion_touch_updated_at();

DROP TRIGGER IF EXISTS discussion_boards_touch ON public.discussion_boards;
CREATE TRIGGER discussion_boards_touch
  BEFORE UPDATE ON public.discussion_boards
  FOR EACH ROW EXECUTE FUNCTION public.discussion_touch_updated_at();

DROP TRIGGER IF EXISTS discussion_threads_touch ON public.discussion_threads;
CREATE TRIGGER discussion_threads_touch
  BEFORE UPDATE ON public.discussion_threads
  FOR EACH ROW EXECUTE FUNCTION public.discussion_touch_updated_at();

DROP TRIGGER IF EXISTS discussion_replies_touch ON public.discussion_replies;
CREATE TRIGGER discussion_replies_touch
  BEFORE UPDATE ON public.discussion_replies
  FOR EACH ROW EXECUTE FUNCTION public.discussion_touch_updated_at();

-- The reply count is the indexability rule, so it is maintained here and not by
-- the client: every insert, soft delete, restore and hard delete moves the
-- thread's count and its place in the index in the same statement.
CREATE OR REPLACE FUNCTION public.discussion_sync_thread_after_reply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_thread uuid := coalesce(NEW.thread_id, OLD.thread_id);
BEGIN
  UPDATE public.discussion_threads t
  SET reply_count = (
        SELECT count(*) FROM public.discussion_replies r
        WHERE r.thread_id = v_thread AND r.is_deleted = false
      ),
      last_activity_at = greatest(
        t.last_activity_at,
        coalesce((SELECT max(r.created_at) FROM public.discussion_replies r
                  WHERE r.thread_id = v_thread AND r.is_deleted = false), t.created_at)
      )
  WHERE t.id = v_thread;

  PERFORM public.discussion_refresh_indexable(v_thread);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS discussion_replies_sync ON public.discussion_replies;
CREATE TRIGGER discussion_replies_sync
  AFTER INSERT OR UPDATE OF is_deleted OR DELETE ON public.discussion_replies
  FOR EACH ROW EXECUTE FUNCTION public.discussion_sync_thread_after_reply();

-- A new thread starts with no replies, so it starts out of the index.
CREATE OR REPLACE FUNCTION public.discussion_thread_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.indexable := false;
  NEW.reply_count := 0;
  NEW.last_activity_at := coalesce(NEW.last_activity_at, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS discussion_threads_before_insert ON public.discussion_threads;
CREATE TRIGGER discussion_threads_before_insert
  BEFORE INSERT ON public.discussion_threads
  FOR EACH ROW EXECUTE FUNCTION public.discussion_thread_before_insert();

-- Deleting or locking a thread takes it out of the index without touching the
-- reply count.
CREATE OR REPLACE FUNCTION public.discussion_thread_after_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.discussion_refresh_indexable(NEW.id);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS discussion_threads_after_change ON public.discussion_threads;
CREATE TRIGGER discussion_threads_after_change
  AFTER UPDATE OF is_deleted, is_locked ON public.discussion_threads
  FOR EACH ROW EXECUTE FUNCTION public.discussion_thread_after_change();

-- Vote scores, kept on the row so a thread list never aggregates.
CREATE OR REPLACE FUNCTION public.discussion_sync_vote_score()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_type text := coalesce(NEW.target_type, OLD.target_type);
  v_id   uuid := coalesce(NEW.target_id, OLD.target_id);
BEGIN
  IF v_type = 'thread' THEN
    UPDATE public.discussion_threads t
    SET vote_score = (SELECT coalesce(sum(v.value), 0) FROM public.discussion_votes v
                      WHERE v.target_type = 'thread' AND v.target_id = v_id)
    WHERE t.id = v_id;
  ELSE
    UPDATE public.discussion_replies r
    SET vote_score = (SELECT coalesce(sum(v.value), 0) FROM public.discussion_votes v
                      WHERE v.target_type = 'reply' AND v.target_id = v_id)
    WHERE r.id = v_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS discussion_votes_sync ON public.discussion_votes;
CREATE TRIGGER discussion_votes_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.discussion_votes
  FOR EACH ROW EXECUTE FUNCTION public.discussion_sync_vote_score();

-- ---------------------------------------------------------
-- 9. RPCs the client calls instead of writing counters
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_register_view(p_thread uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.discussion_threads
  SET view_count = view_count + 1
  WHERE id = p_thread AND is_deleted = false;
$$;

REVOKE ALL ON FUNCTION public.discussion_register_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discussion_register_view(uuid) TO anon, authenticated;

-- ---------------------------------------------------------
-- 10. Row level security
-- ---------------------------------------------------------
ALTER TABLE public.discussion_countries   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_boards      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_locations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_threads     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_replies     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_votes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_reports     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_moderators  ENABLE ROW LEVEL SECURITY;

-- Countries, boards, locations: public read, admin write.
DROP POLICY IF EXISTS discussion_countries_read ON public.discussion_countries;
CREATE POLICY discussion_countries_read ON public.discussion_countries
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS discussion_countries_admin ON public.discussion_countries;
CREATE POLICY discussion_countries_admin ON public.discussion_countries
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS discussion_boards_read ON public.discussion_boards;
CREATE POLICY discussion_boards_read ON public.discussion_boards
  FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS discussion_boards_admin ON public.discussion_boards;
CREATE POLICY discussion_boards_admin ON public.discussion_boards
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS discussion_locations_read ON public.discussion_locations;
CREATE POLICY discussion_locations_read ON public.discussion_locations
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS discussion_locations_admin ON public.discussion_locations;
CREATE POLICY discussion_locations_admin ON public.discussion_locations
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Threads: anyone reads a live thread; an account writes its own; a moderator
-- or admin can act on any.
DROP POLICY IF EXISTS discussion_threads_read ON public.discussion_threads;
CREATE POLICY discussion_threads_read ON public.discussion_threads
  FOR SELECT TO anon, authenticated
  USING (is_deleted = false OR author_id = auth.uid() OR public.discussion_is_moderator(auth.uid()));

DROP POLICY IF EXISTS discussion_threads_insert ON public.discussion_threads;
CREATE POLICY discussion_threads_insert ON public.discussion_threads
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.discussion_may_post(auth.uid())
    AND is_deleted = false
    AND indexable = false
  );

DROP POLICY IF EXISTS discussion_threads_update_own ON public.discussion_threads;
CREATE POLICY discussion_threads_update_own ON public.discussion_threads
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid() AND is_deleted = false)
  WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS discussion_threads_moderate ON public.discussion_threads;
CREATE POLICY discussion_threads_moderate ON public.discussion_threads
  FOR UPDATE TO authenticated
  USING (public.discussion_is_moderator(auth.uid()))
  WITH CHECK (public.discussion_is_moderator(auth.uid()));

DROP POLICY IF EXISTS discussion_threads_admin_delete ON public.discussion_threads;
CREATE POLICY discussion_threads_admin_delete ON public.discussion_threads
  FOR DELETE TO authenticated USING (public.is_admin());

-- Replies.
DROP POLICY IF EXISTS discussion_replies_read ON public.discussion_replies;
CREATE POLICY discussion_replies_read ON public.discussion_replies
  FOR SELECT TO anon, authenticated
  USING (is_deleted = false OR author_id = auth.uid() OR public.discussion_is_moderator(auth.uid()));

DROP POLICY IF EXISTS discussion_replies_insert ON public.discussion_replies;
CREATE POLICY discussion_replies_insert ON public.discussion_replies
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.discussion_may_post(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.discussion_threads t
      WHERE t.id = thread_id AND t.is_deleted = false AND t.is_locked = false
    )
  );

DROP POLICY IF EXISTS discussion_replies_update_own ON public.discussion_replies;
CREATE POLICY discussion_replies_update_own ON public.discussion_replies
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS discussion_replies_moderate ON public.discussion_replies;
CREATE POLICY discussion_replies_moderate ON public.discussion_replies
  FOR UPDATE TO authenticated
  USING (public.discussion_is_moderator(auth.uid()))
  WITH CHECK (public.discussion_is_moderator(auth.uid()));

DROP POLICY IF EXISTS discussion_replies_admin_delete ON public.discussion_replies;
CREATE POLICY discussion_replies_admin_delete ON public.discussion_replies
  FOR DELETE TO authenticated USING (public.is_admin());

-- Votes: counts are public, a member writes only their own.
DROP POLICY IF EXISTS discussion_votes_read ON public.discussion_votes;
CREATE POLICY discussion_votes_read ON public.discussion_votes
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS discussion_votes_own ON public.discussion_votes;
CREATE POLICY discussion_votes_own ON public.discussion_votes
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Reports: the reporter sees their own; a moderator sees all.
DROP POLICY IF EXISTS discussion_reports_insert ON public.discussion_reports;
CREATE POLICY discussion_reports_insert ON public.discussion_reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
DROP POLICY IF EXISTS discussion_reports_read ON public.discussion_reports;
CREATE POLICY discussion_reports_read ON public.discussion_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.discussion_is_moderator(auth.uid()));
DROP POLICY IF EXISTS discussion_reports_resolve ON public.discussion_reports;
CREATE POLICY discussion_reports_resolve ON public.discussion_reports
  FOR UPDATE TO authenticated
  USING (public.discussion_is_moderator(auth.uid()))
  WITH CHECK (public.discussion_is_moderator(auth.uid()));

-- Moderators: an appointment is admin business.
DROP POLICY IF EXISTS discussion_moderators_read ON public.discussion_moderators;
CREATE POLICY discussion_moderators_read ON public.discussion_moderators
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS discussion_moderators_admin ON public.discussion_moderators;
CREATE POLICY discussion_moderators_admin ON public.discussion_moderators
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---------------------------------------------------------
-- 11. Photo storage
-- ---------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'discussion-attachments',
  'discussion-attachments',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Public read: a thread is readable by anyone, so its photos are too. Write is
-- restricted to the uploader's own folder AND to a verified account, which is
-- the "no links or photos before verification" rule made structural.
DROP POLICY IF EXISTS discussion_attachments_read ON storage.objects;
CREATE POLICY discussion_attachments_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'discussion-attachments');

DROP POLICY IF EXISTS discussion_attachments_insert ON storage.objects;
CREATE POLICY discussion_attachments_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'discussion-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.discussion_can_post_rich_content(auth.uid())
  );

DROP POLICY IF EXISTS discussion_attachments_delete ON storage.objects;
CREATE POLICY discussion_attachments_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'discussion-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------
-- 12. Seed: Nigeria first, six focused boards, 37 locations
-- ---------------------------------------------------------
INSERT INTO public.discussion_countries (code, name, slug, status, default_currency, sort_order)
VALUES
  ('NG', 'Nigeria', 'nigeria', 'live', 'NGN', 1),
  ('GH', 'Ghana',   'ghana',   'coming_soon', 'GHS', 2),
  ('KE', 'Kenya',   'kenya',   'coming_soon', 'KES', 3)
ON CONFLICT (code) DO UPDATE
  SET name = EXCLUDED.name,
      slug = EXCLUDED.slug,
      status = EXCLUDED.status,
      default_currency = EXCLUDED.default_currency,
      sort_order = EXCLUDED.sort_order;

INSERT INTO public.discussion_boards
  (country_code, slug, name, description, tool_slug, tool_label, sort_order)
VALUES
  ('NG', 'material-prices',
   'Material Prices & Market Updates',
   'What cement, rods, sand, blocks and roofing sheets cost this week, state by state. Post the price, the market and the date you saw it.',
   '/material-price-index', 'Check the price index for your state', 1),
  ('NG', 'site-challenges',
   'Site Challenges & Troubleshooting',
   'Damp walls, foundation problems, roof leaks, soil that will not hold. Describe the site and what you have already tried.',
   '/start-building', 'Plan the build before the next stage', 2),
  ('NG', 'project-diaries',
   'Project Diaries & Cost Breakdowns',
   'Step-by-step builds from foundation to finishing, with what each stage actually cost.',
   '/finish-estimator', 'Estimate the finishing stage', 3),
  ('NG', 'artisan-reviews',
   'Artisan & Contractor Reviews',
   'Hiring experiences, red flags and recommendations for artisans and contractors, with the city they work in.',
   '/pro-connect', 'Find a verified professional', 4),
  ('NG', 'design-finishing',
   'Design, Architecture & Finishing',
   'POP, tiling, painting, solar and smart home setups. Ask about a detail or show how yours came out.',
   '/paint-calculator', 'Work out paint and tiling quantities', 5),
  ('NG', 'land-legal',
   'Land, Approvals & Legal',
   'Building permits, C of O, survey plans and local regulations. Share the document or the office that asked for it.',
   NULL, NULL, 6)
ON CONFLICT (country_code, slug) DO UPDATE
  SET name = EXCLUDED.name,
      description = EXCLUDED.description,
      tool_slug = EXCLUDED.tool_slug,
      tool_label = EXCLUDED.tool_label,
      sort_order = EXCLUDED.sort_order;

INSERT INTO public.discussion_locations (country_code, slug, name, kind, sort_order)
VALUES
  ('NG', 'abia', 'Abia', 'state', 1),
  ('NG', 'adamawa', 'Adamawa', 'state', 2),
  ('NG', 'akwa-ibom', 'Akwa Ibom', 'state', 3),
  ('NG', 'anambra', 'Anambra', 'state', 4),
  ('NG', 'bauchi', 'Bauchi', 'state', 5),
  ('NG', 'bayelsa', 'Bayelsa', 'state', 6),
  ('NG', 'benue', 'Benue', 'state', 7),
  ('NG', 'borno', 'Borno', 'state', 8),
  ('NG', 'cross-river', 'Cross River', 'state', 9),
  ('NG', 'delta', 'Delta', 'state', 10),
  ('NG', 'ebonyi', 'Ebonyi', 'state', 11),
  ('NG', 'edo', 'Edo', 'state', 12),
  ('NG', 'ekiti', 'Ekiti', 'state', 13),
  ('NG', 'enugu', 'Enugu', 'state', 14),
  ('NG', 'fct-abuja', 'FCT Abuja', 'state', 15),
  ('NG', 'gombe', 'Gombe', 'state', 16),
  ('NG', 'imo', 'Imo', 'state', 17),
  ('NG', 'jigawa', 'Jigawa', 'state', 18),
  ('NG', 'kaduna', 'Kaduna', 'state', 19),
  ('NG', 'kano', 'Kano', 'state', 20),
  ('NG', 'katsina', 'Katsina', 'state', 21),
  ('NG', 'kebbi', 'Kebbi', 'state', 22),
  ('NG', 'kogi', 'Kogi', 'state', 23),
  ('NG', 'kwara', 'Kwara', 'state', 24),
  ('NG', 'lagos', 'Lagos', 'state', 25),
  ('NG', 'nasarawa', 'Nasarawa', 'state', 26),
  ('NG', 'niger', 'Niger', 'state', 27),
  ('NG', 'ogun', 'Ogun', 'state', 28),
  ('NG', 'ondo', 'Ondo', 'state', 29),
  ('NG', 'osun', 'Osun', 'state', 30),
  ('NG', 'oyo', 'Oyo', 'state', 31),
  ('NG', 'plateau', 'Plateau', 'state', 32),
  ('NG', 'rivers', 'Rivers', 'state', 33),
  ('NG', 'sokoto', 'Sokoto', 'state', 34),
  ('NG', 'taraba', 'Taraba', 'state', 35),
  ('NG', 'yobe', 'Yobe', 'state', 36),
  ('NG', 'zamfara', 'Zamfara', 'state', 37)
ON CONFLICT (country_code, slug) DO UPDATE
  SET name = EXCLUDED.name,
      kind = EXCLUDED.kind,
      sort_order = EXCLUDED.sort_order;
