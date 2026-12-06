-- Pin the search_path on every SECURITY DEFINER function that lacks one.
--
-- A definer function runs with the owner's privileges, so an unpinned
-- search_path lets a caller who can create objects in a schema earlier on
-- the path decide which table a name resolves to. Pinning it to public and
-- the extension schema keeps the extensions the functions call (pgcrypto,
-- uuid generation) reachable while removing the caller's choice.
--
-- ARCHIE functions are deliberately untouched: they are outside this
-- project's operations.

alter function public.admin_adjust_credits_v2(uuid,uuid,integer,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.admin_adjust_credits(uuid,uuid,integer,text) set search_path = public, extensions, pg_temp;
alter function public.admin_approve_nin(uuid,uuid) set search_path = public, extensions, pg_temp;
alter function public.admin_get_nin_history(uuid) set search_path = public, extensions, pg_temp;
alter function public.admin_get_nin_submissions(text) set search_path = public, extensions, pg_temp;
alter function public.admin_get_worker_report_details(uuid) set search_path = public, extensions, pg_temp;
alter function public.admin_reject_nin(uuid,uuid,text) set search_path = public, extensions, pg_temp;
alter function public.award_ad_credits(uuid,text,text,integer,jsonb) set search_path = public, extensions, pg_temp;
alter function public.award_offerwall_credits(uuid,text,text,integer,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.consume_reward_grant(uuid,text) set search_path = public, extensions, pg_temp;
alter function public.credit_token_purchase(uuid,text,integer,integer,jsonb,text,text) set search_path = public, extensions, pg_temp;
alter function public.decrement_listing_bid_count() set search_path = public, extensions, pg_temp;
alter function public.delete_procurement_record(uuid) set search_path = public, extensions, pg_temp;
alter function public.find_nearby_listings(double precision,double precision,integer,text,text) set search_path = public, extensions, pg_temp;
alter function public.find_nearby_products(double precision,double precision,integer,uuid,integer) set search_path = public, extensions, pg_temp;
alter function public.find_nearby_professionals(double precision,double precision,integer,text,numeric,boolean) set search_path = public, extensions, pg_temp;
alter function public.fn_refresh_crowdsourced_benchmark() set search_path = public, extensions, pg_temp;
alter function public.generate_marketplace_order_number() set search_path = public, extensions, pg_temp;
alter function public.generate_weekly_mission_if_needed() set search_path = public, extensions, pg_temp;
alter function public.get_message_recipient_subscriptions(uuid) set search_path = public, extensions, pg_temp;
alter function public.get_price_update_summaries(uuid,integer) set search_path = public, extensions, pg_temp;
alter function public.get_user_push_subscriptions(uuid) set search_path = public, extensions, pg_temp;
alter function public.get_user_verification_tier(uuid) set search_path = public, extensions, pg_temp;
alter function public.handle_predictive_analysis_touch() set search_path = public, extensions, pg_temp;
alter function public.increment_listing_bid_count() set search_path = public, extensions, pg_temp;
alter function public.increment_product_view_count(uuid) set search_path = public, extensions, pg_temp;
alter function public.increment_view_count(uuid) set search_path = public, extensions, pg_temp;
alter function public.on_bid_accepted_create_order() set search_path = public, extensions, pg_temp;
alter function public.price_submissions_consensus() set search_path = public, extensions, pg_temp;
alter function public.promote_to_admin(text) set search_path = public, extensions, pg_temp;
alter function public.record_activity(uuid,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.reverse_offerwall_credits(uuid,text,text,text,integer,jsonb) set search_path = public, extensions, pg_temp;
alter function public.search_marketplace_products(text,uuid,numeric,numeric,text,text,text,boolean,text,integer,integer) set search_path = public, extensions, pg_temp;
alter function public.seed_reward_catalogue() set search_path = public, extensions, pg_temp;
alter function public.spend_credits(uuid,text,integer,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.unlock_ai_feature_via_ad(uuid,text,text,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.unlock_guest_daily_ai_allowance(text,text,text,jsonb) set search_path = public, extensions, pg_temp;
alter function public.update_mission_progress(uuid,text,integer) set search_path = public, extensions, pg_temp;
alter function public.update_pro_profile_rating() set search_path = public, extensions, pg_temp;

-- The staging table for price promotions held rows with no row level
-- security. It is service-role only, so nothing anonymous could read it,
-- but a table that holds prices should not be the one exception in the
-- schema.
alter table public.estimation_prices_pre_promotion enable row level security;
