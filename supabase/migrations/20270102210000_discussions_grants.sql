-- =========================================================
-- FRELUX DISCUSSIONS: TABLE PRIVILEGES
--
-- RLS decides which rows a role may touch; a GRANT decides whether the role may
-- touch the table at all. The foundation migration created the policies but the
-- tables came out with no grants for anon or authenticated, so a public read
-- answered 42501 "permission denied" before RLS was ever consulted.
--
-- The split here follows the product rule: reading is public, writing needs an
-- account, and moderation needs a moderator. RLS still holds every row rule;
-- these grants are only the door.
-- =========================================================

-- Read: anyone, including a crawler with no session.
GRANT SELECT ON public.discussion_countries  TO anon, authenticated;
GRANT SELECT ON public.discussion_boards     TO anon, authenticated;
GRANT SELECT ON public.discussion_locations  TO anon, authenticated;
GRANT SELECT ON public.discussion_threads    TO anon, authenticated;
GRANT SELECT ON public.discussion_replies    TO anon, authenticated;
GRANT SELECT ON public.discussion_votes      TO anon, authenticated;

-- Write: an account. Which rows it may write is the policies' business.
GRANT INSERT, UPDATE ON public.discussion_threads TO authenticated;
GRANT INSERT, UPDATE ON public.discussion_replies TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_votes TO authenticated;
GRANT INSERT, UPDATE ON public.discussion_reports TO authenticated;
GRANT DELETE ON public.discussion_threads TO authenticated;
GRANT DELETE ON public.discussion_replies TO authenticated;

-- Moderation appointments and the country/board catalogue are admin surfaces;
-- the admin policies are the gate, so authenticated needs the grant to reach
-- them.
GRANT INSERT, UPDATE, DELETE ON public.discussion_countries  TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_boards     TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_locations  TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_moderators TO authenticated;
GRANT SELECT ON public.discussion_moderators TO authenticated;

-- Anon must never write, so nothing is granted to it beyond SELECT above.
REVOKE INSERT, UPDATE, DELETE ON public.discussion_threads FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.discussion_replies FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.discussion_votes FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.discussion_reports FROM anon;
