-- =========================================================
-- Pin the last unpinned SECURITY DEFINER function
-- =========================================================
-- 20261206030000 pinned every definer function it knew about, and the list it
-- worked from was missing public.archie_touch_conversation(), which was added
-- by the Archie work afterwards. A SECURITY DEFINER function without a pinned
-- search_path can be hijacked by a caller who controls an earlier schema in the
-- path, so it is pinned here the same way and with the same guard: the ALTER
-- only runs when the function is present, and it creates nothing, so replaying
-- this on a database that has never seen Archie is a no-op rather than an error.
-- =========================================================

do $$ begin
  if to_regprocedure('public.archie_touch_conversation()') is not null then
    alter function public.archie_touch_conversation() set search_path = public, extensions, pg_temp;
  end if;
end $$;
