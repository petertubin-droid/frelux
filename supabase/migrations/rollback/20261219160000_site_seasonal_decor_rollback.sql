ALTER TABLE public.site_settings
  DROP CONSTRAINT IF EXISTS site_settings_seasonal_decor_object;
ALTER TABLE public.site_settings
  DROP COLUMN IF EXISTS seasonal_decor;
