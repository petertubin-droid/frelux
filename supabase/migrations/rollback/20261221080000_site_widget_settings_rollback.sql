ALTER TABLE public.site_settings
  DROP CONSTRAINT IF EXISTS site_settings_widget_settings_object;
ALTER TABLE public.site_settings
  DROP COLUMN IF EXISTS widget_settings;
