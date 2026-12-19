-- Seasonal decorations for the FRELUX name and site (Admin > Seasonal
-- Decorations). Stored on the single site_settings row, read publicly through
-- the existing site_settings_public_read policy and written by admins through
-- site_settings_admin_write. The app normalises every value it reads, so a
-- NULL or partial object simply means "decorations off".
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS seasonal_decor jsonb DEFAULT NULL;

COMMENT ON COLUMN public.site_settings.seasonal_decor IS
  'Admin seasonal look: { enabled, theme, schedule{mode,start,end}, accessory, wordmark, animation, speed, particles, density, scope, allowVisitorDismiss, greeting }. Consumed by src/lib/seasonal/.';

-- Reject non-object values so a bad manual edit cannot store an array/string.
ALTER TABLE public.site_settings
  DROP CONSTRAINT IF EXISTS site_settings_seasonal_decor_object;
ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_seasonal_decor_object
  CHECK (seasonal_decor IS NULL OR jsonb_typeof(seasonal_decor) = 'object');
