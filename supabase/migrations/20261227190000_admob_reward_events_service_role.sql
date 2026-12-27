-- admob_reward_events is written and read only by the AdMob SSV edge function,
-- which runs with the service role. Since the 2026-09-10 privilege cleanup a new
-- table has no privileges until granted, so the function would get
-- "permission denied". Visitors (anon, authenticated) stay revoked.
GRANT SELECT, INSERT, UPDATE ON TABLE public.admob_reward_events TO service_role;
