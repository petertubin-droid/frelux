-- Track when each user last visited the platform so admins can identify
-- loyal, returning, and lapsed users for rewards, discounts, or temporary
-- premium access.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_visited_at timestamptz;

-- Seed existing accounts from auth.users.last_sign_in_at where available.
UPDATE public.profiles p
SET last_visited_at = u.last_sign_in_at
FROM auth.users u
WHERE u.id = p.id
  AND p.last_visited_at IS NULL
  AND u.last_sign_in_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_last_visited_at_idx
  ON public.profiles (last_visited_at DESC NULLS LAST);

-- Self-scoped heartbeat RPC. Updates only the caller's own row and throttles
-- writes to once every 15 minutes so normal navigation never adds write load.
CREATE OR REPLACE FUNCTION public.record_user_visit()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  own_id uuid := auth.uid();
  updated_rows integer := 0;
BEGIN
  IF own_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET last_visited_at = now()
  WHERE id = own_id
    AND (
      last_visited_at IS NULL
      OR last_visited_at < now() - interval '15 minutes'
    );

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_visit() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_user_visit() TO authenticated;
