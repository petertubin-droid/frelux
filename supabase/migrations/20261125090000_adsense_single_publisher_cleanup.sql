-- ==========================================================================
-- Migration: 20261125090000_adsense_single_publisher_cleanup.sql
--
-- One AdSense publisher, stated once. The settings row had accumulated
-- additional publisher ids alongside the primary one, which is how a site ends
-- up serving ad code for more than one account.
--
-- RECONSTRUCTED. This migration was applied to production on 2026-11-25 with no
-- file in the repository, so the original statements could not be recovered.
-- What is written here reproduces the state it left behind, read back from the
-- live row: publisher ca-pub-4906239537212380, no additional publisher ids.
--
-- Safe to re-run: it only writes when the row differs from that state, and it
-- never moves updated_at, so replaying it cannot rewrite history.
-- ==========================================================================

update public.site_settings
set adsense_publisher_id = 'ca-pub-4906239537212380',
    adsense_additional_publisher_ids = '',
    updated_at = updated_at
where id = '00000000-0000-0000-0000-000000000001'
  and (
    adsense_publisher_id is distinct from 'ca-pub-4906239537212380'
    or coalesce(adsense_additional_publisher_ids, '') <> ''
  );
