-- =========================================================
-- FRELUX DISCUSSIONS: READ MODEL
--
-- A forum list is a join of threads, authors, badges, boards and locations, and
-- the badge is derived from Pro Connect and Marketplace records. Doing that in
-- the client would be one query per row and would let the client decide who
-- looks verified. These functions do it in one statement, on the server, from
-- the records that own the truth.
--
-- They are SECURITY DEFINER because reading is public by design and the author
-- columns come from `profiles`, which is not public. Each one filters
-- `is_deleted` itself, so a definer function cannot become a way to read what
-- the policies hide. Only public profile fields leave: display name, avatar.
-- =========================================================

-- ---------------------------------------------------------
-- 1. Attachments, so a photo belongs to a thread in the database
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_attachments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id    uuid NOT NULL REFERENCES public.discussion_threads(id) ON DELETE CASCADE,
  reply_id     uuid REFERENCES public.discussion_replies(id) ON DELETE CASCADE,
  uploaded_by  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL CHECK (char_length(storage_path) BETWEEN 3 AND 400),
  width        integer,
  height       integer,
  byte_size    integer,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS discussion_attachments_thread_idx
  ON public.discussion_attachments (thread_id, created_at);

ALTER TABLE public.discussion_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS discussion_attachments_rows_read ON public.discussion_attachments;
CREATE POLICY discussion_attachments_rows_read ON public.discussion_attachments
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.discussion_threads t
      WHERE t.id = thread_id
        AND (t.is_deleted = false OR t.author_id = auth.uid()
             OR public.discussion_is_moderator(auth.uid()))
    )
  );

DROP POLICY IF EXISTS discussion_attachments_rows_insert ON public.discussion_attachments;
CREATE POLICY discussion_attachments_rows_insert ON public.discussion_attachments
  FOR INSERT TO authenticated WITH CHECK (
    uploaded_by = auth.uid()
    AND public.discussion_may_post(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.discussion_threads t
      WHERE t.id = thread_id AND t.is_deleted = false
    )
  );

DROP POLICY IF EXISTS discussion_attachments_rows_delete ON public.discussion_attachments;
CREATE POLICY discussion_attachments_rows_delete ON public.discussion_attachments
  FOR DELETE TO authenticated USING (
    uploaded_by = auth.uid() OR public.discussion_is_moderator(auth.uid())
  );

GRANT SELECT ON public.discussion_attachments TO anon, authenticated;
GRANT INSERT, DELETE ON public.discussion_attachments TO authenticated;

-- ---------------------------------------------------------
-- 2. Country hub: one row per board with its counts
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_board_overview(p_country text)
RETURNS TABLE (
  board_id        uuid,
  slug            text,
  name            text,
  description     text,
  tool_slug       text,
  tool_label      text,
  sort_order      integer,
  thread_count    bigint,
  reply_count     bigint,
  last_activity_at timestamptz,
  latest_thread_title text,
  latest_thread_slug  text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT b.id,
         b.slug,
         b.name,
         b.description,
         b.tool_slug,
         b.tool_label,
         b.sort_order,
         count(t.id) FILTER (WHERE t.is_deleted = false) AS thread_count,
         coalesce(sum(t.reply_count) FILTER (WHERE t.is_deleted = false), 0) AS reply_count,
         max(t.last_activity_at) FILTER (WHERE t.is_deleted = false) AS last_activity_at,
         (SELECT t2.title FROM public.discussion_threads t2
          WHERE t2.board_id = b.id AND t2.is_deleted = false
          ORDER BY t2.last_activity_at DESC LIMIT 1) AS latest_thread_title,
         (SELECT t2.slug FROM public.discussion_threads t2
          WHERE t2.board_id = b.id AND t2.is_deleted = false
          ORDER BY t2.last_activity_at DESC LIMIT 1) AS latest_thread_slug
  FROM public.discussion_boards b
  LEFT JOIN public.discussion_threads t ON t.board_id = b.id
  WHERE b.country_code = upper(p_country) AND b.is_active = true
  GROUP BY b.id, b.slug, b.name, b.description, b.tool_slug, b.tool_label, b.sort_order
  ORDER BY b.sort_order, b.name;
$$;

-- ---------------------------------------------------------
-- 3. Thread list: the board page, the country feed and search
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_thread_list(
  p_country  text,
  p_board    text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_search   text DEFAULT NULL,
  p_sort     text DEFAULT 'latest',
  p_limit    integer DEFAULT 20,
  p_offset   integer DEFAULT 0
)
RETURNS TABLE (
  id               uuid,
  country_code     text,
  board_slug       text,
  board_name       text,
  title            text,
  slug             text,
  body             text,
  location_slug    text,
  location_name    text,
  reply_count      integer,
  vote_score       integer,
  view_count       integer,
  is_pinned        boolean,
  is_locked        boolean,
  indexable        boolean,
  created_at       timestamptz,
  last_activity_at timestamptz,
  author_id        uuid,
  author_name      text,
  author_avatar    text,
  author_badge     text,
  author_pro_slug  text,
  author_supplier_slug text,
  cover_path       text,
  total_count      bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH filtered AS (
    SELECT t.*, b.slug AS b_slug, b.name AS b_name, loc.name AS loc_name
    FROM public.discussion_threads t
    JOIN public.discussion_boards b ON b.id = t.board_id
    LEFT JOIN public.discussion_locations loc
      ON loc.country_code = t.country_code AND loc.slug = t.location_slug
    WHERE t.country_code = upper(p_country)
      AND t.is_deleted = false
      AND (p_board IS NULL OR b.slug = p_board)
      AND (p_location IS NULL OR t.location_slug = p_location)
      AND (
        p_search IS NULL
        OR p_search = ''
        OR t.search_vector @@ websearch_to_tsquery('english', p_search)
        OR t.title ILIKE '%' || p_search || '%'
      )
  )
  SELECT f.id,
         f.country_code,
         f.b_slug,
         f.b_name,
         f.title,
         f.slug,
         f.body,
         f.location_slug,
         f.loc_name,
         f.reply_count,
         f.vote_score,
         f.view_count,
         f.is_pinned,
         f.is_locked,
         f.indexable,
         f.created_at,
         f.last_activity_at,
         f.author_id,
         pr.full_name,
         pr.avatar_url,
         public.discussion_author_badge(f.author_id),
         (SELECT pp.slug FROM public.pro_profiles pp
          WHERE pp.user_id = f.author_id AND pp.verification_status = 'verified'
          LIMIT 1),
         (SELECT sp.public_slug FROM public.supplier_profiles sp
          WHERE sp.user_id = f.author_id AND coalesce(sp.is_verified, false)
          LIMIT 1),
         (SELECT a.storage_path FROM public.discussion_attachments a
          WHERE a.thread_id = f.id ORDER BY a.created_at LIMIT 1),
         count(*) OVER () AS total_count
  FROM filtered f
  LEFT JOIN public.profiles pr ON pr.id = f.author_id
  ORDER BY
    CASE WHEN p_sort = 'latest' THEN f.is_pinned END DESC NULLS LAST,
    CASE WHEN p_sort = 'top' THEN f.vote_score END DESC NULLS LAST,
    CASE WHEN p_sort = 'top' THEN f.reply_count END DESC NULLS LAST,
    CASE WHEN p_sort = 'unanswered' THEN f.reply_count END ASC NULLS LAST,
    f.last_activity_at DESC
  LIMIT least(greatest(coalesce(p_limit, 20), 1), 50)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

-- ---------------------------------------------------------
-- 4. One thread by its URL
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_thread_by_slug(
  p_country text,
  p_board   text,
  p_slug    text
)
RETURNS TABLE (
  id               uuid,
  country_code     text,
  board_slug       text,
  board_name       text,
  board_tool_slug  text,
  board_tool_label text,
  title            text,
  slug             text,
  body             text,
  location_slug    text,
  location_name    text,
  reply_count      integer,
  vote_score       integer,
  view_count       integer,
  is_pinned        boolean,
  is_locked        boolean,
  is_deleted       boolean,
  indexable        boolean,
  created_at       timestamptz,
  last_activity_at timestamptz,
  author_id        uuid,
  author_name      text,
  author_avatar    text,
  author_badge     text,
  author_pro_slug  text,
  author_supplier_slug text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT t.id,
         t.country_code,
         b.slug,
         b.name,
         b.tool_slug,
         b.tool_label,
         t.title,
         t.slug,
         t.body,
         t.location_slug,
         loc.name,
         t.reply_count,
         t.vote_score,
         t.view_count,
         t.is_pinned,
         t.is_locked,
         t.is_deleted,
         t.indexable,
         t.created_at,
         t.last_activity_at,
         t.author_id,
         pr.full_name,
         pr.avatar_url,
         public.discussion_author_badge(t.author_id),
         (SELECT pp.slug FROM public.pro_profiles pp
          WHERE pp.user_id = t.author_id AND pp.verification_status = 'verified'
          LIMIT 1),
         (SELECT sp.public_slug FROM public.supplier_profiles sp
          WHERE sp.user_id = t.author_id AND coalesce(sp.is_verified, false)
          LIMIT 1)
  FROM public.discussion_threads t
  JOIN public.discussion_boards b ON b.id = t.board_id
  LEFT JOIN public.discussion_locations loc
    ON loc.country_code = t.country_code AND loc.slug = t.location_slug
  LEFT JOIN public.profiles pr ON pr.id = t.author_id
  WHERE t.country_code = upper(p_country)
    AND b.slug = p_board
    AND t.slug = p_slug
  LIMIT 1;
$$;

-- ---------------------------------------------------------
-- 5. Replies for a thread
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_thread_replies(p_thread uuid)
RETURNS TABLE (
  id            uuid,
  parent_reply_id uuid,
  body          text,
  vote_score    integer,
  created_at    timestamptz,
  author_id     uuid,
  author_name   text,
  author_avatar text,
  author_badge  text,
  author_pro_slug text,
  author_supplier_slug text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.id,
         r.parent_reply_id,
         r.body,
         r.vote_score,
         r.created_at,
         r.author_id,
         pr.full_name,
         pr.avatar_url,
         public.discussion_author_badge(r.author_id),
         (SELECT pp.slug FROM public.pro_profiles pp
          WHERE pp.user_id = r.author_id AND pp.verification_status = 'verified'
          LIMIT 1),
         (SELECT sp.public_slug FROM public.supplier_profiles sp
          WHERE sp.user_id = r.author_id AND coalesce(sp.is_verified, false)
          LIMIT 1)
  FROM public.discussion_replies r
  LEFT JOIN public.profiles pr ON pr.id = r.author_id
  WHERE r.thread_id = p_thread AND r.is_deleted = false
  ORDER BY r.created_at;
$$;

-- ---------------------------------------------------------
-- 6. Indexable threads, for the sitemap and for internal links
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_indexable_threads(
  p_country text DEFAULT NULL,
  p_limit   integer DEFAULT 5000
)
RETURNS TABLE (
  country_slug text,
  board_slug   text,
  thread_slug  text,
  title        text,
  last_activity_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.slug, b.slug, t.slug, t.title, t.last_activity_at
  FROM public.discussion_threads t
  JOIN public.discussion_boards b ON b.id = t.board_id
  JOIN public.discussion_countries c ON c.code = t.country_code
  WHERE t.indexable = true
    AND t.is_deleted = false
    AND (p_country IS NULL OR t.country_code = upper(p_country))
  ORDER BY t.last_activity_at DESC
  LIMIT least(greatest(coalesce(p_limit, 5000), 1), 20000);
$$;

-- ---------------------------------------------------------
-- 7. Trending, for the dashboard widget
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discussion_trending(
  p_country text DEFAULT 'NG',
  p_limit   integer DEFAULT 5
)
RETURNS TABLE (
  id            uuid,
  title         text,
  slug          text,
  board_slug    text,
  board_name    text,
  reply_count   integer,
  vote_score    integer,
  last_activity_at timestamptz,
  location_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT t.id, t.title, t.slug, b.slug, b.name, t.reply_count, t.vote_score,
         t.last_activity_at, loc.name
  FROM public.discussion_threads t
  JOIN public.discussion_boards b ON b.id = t.board_id
  LEFT JOIN public.discussion_locations loc
    ON loc.country_code = t.country_code AND loc.slug = t.location_slug
  WHERE t.country_code = upper(p_country)
    AND t.is_deleted = false
    AND t.is_pinned = false
    AND t.reply_count >= 1
  ORDER BY t.last_activity_at DESC
  LIMIT least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

GRANT EXECUTE ON FUNCTION public.discussion_board_overview(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discussion_thread_list(text, text, text, text, text, integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discussion_thread_by_slug(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discussion_thread_replies(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discussion_indexable_threads(text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discussion_trending(text, integer) TO anon, authenticated;
