-- Site-wide widget switches (Admin > Settings > Navigation & Floating Widgets).
-- Until now the mobile bottom navigation bar and live chat switches were kept
-- in the admin's browser only, so visitors never saw them change. They now
-- live on the single site_settings row: read publicly through the existing
-- site_settings_public_read policy, written by admins through
-- site_settings_admin_write. The app normalises what it reads, so NULL or a
-- partial object means "off" for the missing switch.
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS widget_settings jsonb DEFAULT NULL;

COMMENT ON COLUMN public.site_settings.widget_settings IS
  'Site-wide widget switches: { bottomNavEnabled: boolean, liveChatEnabled: boolean }. Consumed by src/lib/widget-settings.ts.';

ALTER TABLE public.site_settings
  DROP CONSTRAINT IF EXISTS site_settings_widget_settings_object;
ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_widget_settings_object
  CHECK (widget_settings IS NULL OR jsonb_typeof(widget_settings) = 'object');
