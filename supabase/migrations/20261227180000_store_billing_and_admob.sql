-- Store app (Capacitor) billing and AdMob rewarded videos.
--
-- 1. Google Play Billing and Apple In-App Purchase grant plans through the
--    same subscription_purchases ledger as Paystack/Flutterwave, so the
--    provider check gains 'google_play' and 'app_store'.
-- 2. admob_reward_events: one row per AdMob server-side verification (SSV)
--    callback. transaction_id is unique, so a replayed callback grants
--    nothing twice; nonce lets the app ask "has my reward arrived?".
--    Service role only: RLS on with no policies.

DO $$
BEGIN
  ALTER TABLE public.subscription_purchases
    DROP CONSTRAINT IF EXISTS subscription_purchases_provider_check;
  ALTER TABLE public.subscription_purchases
    ADD CONSTRAINT subscription_purchases_provider_check
    CHECK (provider IN ('paystack', 'flutterwave', 'btcpay', 'nowpayments', 'google_play', 'app_store'));
EXCEPTION
  WHEN undefined_table THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.admob_reward_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text NOT NULL UNIQUE,
  nonce          text NOT NULL UNIQUE,
  tool_key       text NOT NULL,
  client_hash    text NOT NULL,
  user_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ad_unit        text,
  reward_amount  numeric,
  granted        boolean NOT NULL DEFAULT false,
  refusal        text,
  expires_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admob_reward_events_client
  ON public.admob_reward_events (client_hash, tool_key, created_at DESC);

ALTER TABLE public.admob_reward_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admob_reward_events FROM anon, authenticated;
