-- Automatic crawl visibility and SEO metadata for current and upcoming
-- FRELUX Marketplace shops, building materials, and job listings.
--
-- 1. Stores public IndexNow verification settings in a locked-down config table
--    (no anon/authenticated access; only SECURITY DEFINER triggers read it).
-- 2. Auto-populates missing seo_title / seo_description and maintains
--    seo_indexable on every INSERT or UPDATE of marketplace_products and
--    marketplace_listings (active non-removed listings default to indexable;
--    removed or admin-removed listings are automatically marked non-indexable).
-- 3. Asynchronously notifies IndexNow via pg_net when a listing is published or
--    meaningfully updated while active and indexable. Network or extension
--    errors only emit a warning so publishing never fails.
-- 4. Backfills existing active rows (including current shops and goods).

CREATE TABLE IF NOT EXISTS public.marketplace_seo_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  site_url text NOT NULL DEFAULT 'https://freluxtools.com',
  site_host text NOT NULL DEFAULT 'freluxtools.com',
  indexnow_key text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.marketplace_seo_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_seo_config FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_seo_config FROM PUBLIC, anon, authenticated;

INSERT INTO public.marketplace_seo_config (id, site_url, site_host, indexnow_key)
VALUES (true, 'https://freluxtools.com', 'freluxtools.com', '11d7bb0aa8d63cf023368aa4f5ef27a1')
ON CONFLICT (id) DO UPDATE
  SET site_url = EXCLUDED.site_url,
      site_host = EXCLUDED.site_host,
      indexnow_key = EXCLUDED.indexnow_key,
      updated_at = now();

CREATE OR REPLACE FUNCTION public.marketplace_build_seo_title(
  p_title text,
  p_city text,
  p_kind text
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_title text := btrim(coalesce(p_title, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_suffix text;
  v_candidate text;
  v_max_head int;
BEGIN
  IF v_title = '' THEN
    v_title := CASE
      WHEN p_kind = 'shop' THEN 'Building Supply Shop'
      WHEN p_kind = 'job' THEN 'Construction Job'
      ELSE 'Building Material'
    END;
  END IF;

  v_suffix := ' | FRELUX';
  IF v_city <> '' THEN
    v_candidate := v_title || ', ' || v_city || v_suffix;
    IF length(v_candidate) <= 60 THEN
      RETURN v_candidate;
    END IF;
  END IF;

  v_candidate := v_title || v_suffix;
  IF length(v_candidate) <= 60 THEN
    RETURN v_candidate;
  END IF;

  v_max_head := 60 - length(v_suffix) - 3;
  RETURN left(v_title, GREATEST(v_max_head, 10)) || '...' || v_suffix;
END;
$$;

CREATE OR REPLACE FUNCTION public.marketplace_build_seo_description(
  p_description text,
  p_title text,
  p_city text,
  p_state text,
  p_kind text,
  p_opening_hours text,
  p_price numeric,
  p_currency text
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_desc text := btrim(regexp_replace(coalesce(p_description, ''), '[[:space:]]+', ' ', 'g'));
  v_loc text := '';
  v_parts text[] := ARRAY[]::text[];
  v_out text;
BEGIN
  IF btrim(coalesce(p_city, '')) <> '' THEN
    v_loc := btrim(p_city);
  END IF;
  IF btrim(coalesce(p_state, '')) <> '' AND lower(btrim(p_state)) <> lower(v_loc) THEN
    v_loc := CASE WHEN v_loc = '' THEN btrim(p_state) ELSE v_loc || ', ' || btrim(p_state) END;
  END IF;

  IF v_desc <> '' THEN
    v_parts := array_append(v_parts, rtrim(v_desc, '.') || '.');
  ELSE
    v_parts := array_append(v_parts, btrim(coalesce(p_title, 'Marketplace listing')) || ' on FRELUX Marketplace.');
  END IF;

  IF v_loc <> '' THEN
    v_parts := array_append(v_parts, 'Location: ' || v_loc || '.');
  END IF;

  IF p_kind = 'shop' AND btrim(coalesce(p_opening_hours, '')) <> '' THEN
    v_parts := array_append(v_parts, 'Hours: ' || btrim(p_opening_hours) || '.');
  ELSIF p_kind <> 'shop' AND p_price IS NOT NULL AND p_price > 0 AND btrim(coalesce(p_currency, '')) <> '' THEN
    v_parts := array_append(v_parts, 'Listed price: ' || upper(btrim(p_currency)) || ' ' || trim(to_char(p_price, 'FM999999999990.00')) || '.');
  END IF;

  v_out := array_to_string(v_parts, ' ');
  IF length(v_out) < 110 THEN
    v_out := v_out || CASE
      WHEN p_kind = 'shop' THEN ' Browse contact details, address and supply info on FRELUX Marketplace.'
      WHEN p_kind = 'job' THEN ' View project scope and submit a bid on FRELUX Marketplace.'
      ELSE ' View availability, location and seller details on FRELUX Marketplace.'
    END;
  END IF;

  IF length(v_out) > 160 THEN
    RETURN left(v_out, 157) || '...';
  END IF;
  RETURN v_out;
END;
$$;

-- Helper that submits a single public URL to IndexNow asynchronously.
CREATE OR REPLACE FUNCTION public.marketplace_dispatch_indexnow(p_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg record;
  v_url text;
  v_payload jsonb;
BEGIN
  IF p_path IS NULL OR btrim(p_path) = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    RETURN;
  END IF;

  SELECT site_url, site_host, indexnow_key
    INTO v_cfg
    FROM public.marketplace_seo_config
   WHERE id = true;

  IF NOT FOUND OR btrim(coalesce(v_cfg.indexnow_key, '')) = '' THEN
    RETURN;
  END IF;

  v_url := rtrim(v_cfg.site_url, '/') || p_path;
  v_payload := jsonb_build_object(
    'host', v_cfg.site_host,
    'key', v_cfg.indexnow_key,
    'keyLocation', rtrim(v_cfg.site_url, '/') || '/indexnow-key.txt',
    'urlList', jsonb_build_array(v_url)
  );

  PERFORM net.http_post(
    url := 'https://api.indexnow.org/indexnow',
    headers := jsonb_build_object('Content-Type', 'application/json; charset=utf-8'),
    body := v_payload
  );
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'marketplace_dispatch_indexnow failed for %: %', p_path, SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.marketplace_dispatch_indexnow(text) FROM PUBLIC, anon, authenticated;

-- BEFORE trigger: marketplace_products
CREATE OR REPLACE FUNCTION public.marketplace_auto_seo_product()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'removed' OR COALESCE(NEW.admin_removed, false) = true THEN
    NEW.seo_indexable := false;
  ELSIF NEW.status = 'active' AND NEW.seo_indexable IS NULL THEN
    NEW.seo_indexable := true;
  END IF;

  IF NEW.seo_title IS NULL OR btrim(NEW.seo_title) = '' THEN
    NEW.seo_title := public.marketplace_build_seo_title(
      COALESCE(NULLIF(btrim(NEW.business_name), ''), NEW.title),
      NEW.location_city,
      COALESCE(NEW.listing_kind, 'material')
    );
  END IF;

  IF NEW.seo_description IS NULL OR btrim(NEW.seo_description) = '' THEN
    NEW.seo_description := public.marketplace_build_seo_description(
      NEW.description,
      NEW.title,
      NEW.location_city,
      NEW.location_state,
      COALESCE(NEW.listing_kind, 'material'),
      NEW.opening_hours,
      NEW.price,
      NEW.currency
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mp_auto_seo ON public.marketplace_products;
CREATE TRIGGER trg_mp_auto_seo
  BEFORE INSERT OR UPDATE ON public.marketplace_products
  FOR EACH ROW
  EXECUTE FUNCTION public.marketplace_auto_seo_product();

-- BEFORE trigger: marketplace_listings
CREATE OR REPLACE FUNCTION public.marketplace_auto_seo_listing()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.admin_removed, false) = true
     OR COALESCE(NEW.is_active, true) = false
     OR NEW.status IN ('cancelled', 'expired') THEN
    NEW.seo_indexable := false;
  ELSIF NEW.status IN ('open', 'awarded', 'in_progress') AND NEW.seo_indexable IS NULL THEN
    NEW.seo_indexable := true;
  END IF;

  IF NEW.seo_title IS NULL OR btrim(NEW.seo_title) = '' THEN
    NEW.seo_title := public.marketplace_build_seo_title(
      NEW.title,
      NEW.location_city,
      'job'
    );
  END IF;

  IF NEW.seo_description IS NULL OR btrim(NEW.seo_description) = '' THEN
    NEW.seo_description := public.marketplace_build_seo_description(
      NEW.description,
      NEW.title,
      NEW.location_city,
      NEW.location_state,
      'job',
      NULL,
      NEW.budget_max,
      NEW.currency
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ml_auto_seo ON public.marketplace_listings;
CREATE TRIGGER trg_ml_auto_seo
  BEFORE INSERT OR UPDATE ON public.marketplace_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.marketplace_auto_seo_listing();

-- AFTER trigger: marketplace_products IndexNow ping
CREATE OR REPLACE FUNCTION public.marketplace_notify_product_indexnow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_should_ping boolean := false;
BEGIN
  IF NEW.status = 'active'
     AND COALESCE(NEW.admin_removed, false) = false
     AND COALESCE(NEW.seo_indexable, false) = true THEN
    IF TG_OP = 'INSERT' THEN
      v_should_ping := true;
    ELSIF TG_OP = 'UPDATE' THEN
      v_should_ping := (
        OLD.status IS DISTINCT FROM NEW.status
        OR OLD.admin_removed IS DISTINCT FROM NEW.admin_removed
        OR OLD.seo_indexable IS DISTINCT FROM NEW.seo_indexable
        OR OLD.title IS DISTINCT FROM NEW.title
        OR OLD.description IS DISTINCT FROM NEW.description
        OR OLD.price IS DISTINCT FROM NEW.price
        OR OLD.business_name IS DISTINCT FROM NEW.business_name
        OR OLD.opening_hours IS DISTINCT FROM NEW.opening_hours
      );
    END IF;
  END IF;

  IF v_should_ping THEN
    PERFORM public.marketplace_dispatch_indexnow('/marketplace/products/' || NEW.id::text || '/');
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.marketplace_notify_product_indexnow() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_mp_notify_indexnow ON public.marketplace_products;
CREATE TRIGGER trg_mp_notify_indexnow
  AFTER INSERT OR UPDATE ON public.marketplace_products
  FOR EACH ROW
  EXECUTE FUNCTION public.marketplace_notify_product_indexnow();

-- AFTER trigger: marketplace_listings IndexNow ping
CREATE OR REPLACE FUNCTION public.marketplace_notify_listing_indexnow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_should_ping boolean := false;
BEGIN
  IF NEW.status IN ('open', 'awarded', 'in_progress')
     AND COALESCE(NEW.is_active, true) = true
     AND COALESCE(NEW.admin_removed, false) = false
     AND COALESCE(NEW.seo_indexable, false) = true THEN
    IF TG_OP = 'INSERT' THEN
      v_should_ping := true;
    ELSIF TG_OP = 'UPDATE' THEN
      v_should_ping := (
        OLD.status IS DISTINCT FROM NEW.status
        OR OLD.is_active IS DISTINCT FROM NEW.is_active
        OR OLD.admin_removed IS DISTINCT FROM NEW.admin_removed
        OR OLD.seo_indexable IS DISTINCT FROM NEW.seo_indexable
        OR OLD.title IS DISTINCT FROM NEW.title
        OR OLD.description IS DISTINCT FROM NEW.description
      );
    END IF;
  END IF;

  IF v_should_ping THEN
    PERFORM public.marketplace_dispatch_indexnow('/marketplace/' || NEW.id::text || '/');
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.marketplace_notify_listing_indexnow() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_ml_notify_indexnow ON public.marketplace_listings;
CREATE TRIGGER trg_ml_notify_indexnow
  AFTER INSERT OR UPDATE ON public.marketplace_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.marketplace_notify_listing_indexnow();

-- Backfill current active shops and goods so existing listings carry clean
-- SEO metadata and stay indexable immediately.
UPDATE public.marketplace_products
   SET seo_indexable = true,
       seo_title = CASE
         WHEN seo_title IS NULL OR btrim(seo_title) = '' THEN
           public.marketplace_build_seo_title(
             COALESCE(NULLIF(btrim(business_name), ''), title),
             location_city,
             COALESCE(listing_kind, 'material')
           )
         ELSE seo_title
       END,
       seo_description = CASE
         WHEN seo_description IS NULL OR btrim(seo_description) = '' THEN
           public.marketplace_build_seo_description(
             description,
             title,
             location_city,
             location_state,
             COALESCE(listing_kind, 'material'),
             opening_hours,
             price,
             currency
           )
         ELSE seo_description
       END
 WHERE status = 'active'
   AND COALESCE(admin_removed, false) = false
   AND (
     seo_indexable IS DISTINCT FROM true
     OR seo_title IS NULL OR btrim(seo_title) = ''
     OR seo_description IS NULL OR btrim(seo_description) = ''
   );

UPDATE public.marketplace_listings
   SET seo_indexable = true,
       seo_title = CASE
         WHEN seo_title IS NULL OR btrim(seo_title) = '' THEN
           public.marketplace_build_seo_title(title, location_city, 'job')
         ELSE seo_title
       END,
       seo_description = CASE
         WHEN seo_description IS NULL OR btrim(seo_description) = '' THEN
           public.marketplace_build_seo_description(
             description,
             title,
             location_city,
             location_state,
             'job',
             NULL,
             budget_max,
             currency
           )
         ELSE seo_description
       END
 WHERE status IN ('open', 'awarded', 'in_progress')
   AND COALESCE(is_active, true) = true
   AND COALESCE(admin_removed, false) = false
   AND (
     seo_indexable IS DISTINCT FROM true
     OR seo_title IS NULL OR btrim(seo_title) = ''
     OR seo_description IS NULL OR btrim(seo_description) = ''
   );
