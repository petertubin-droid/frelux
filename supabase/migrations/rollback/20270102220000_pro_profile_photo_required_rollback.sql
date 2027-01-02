-- Rollback for 20270102220000_pro_profile_photo_required.sql:
-- restore the indexing rule without the photo requirement (function bodies
-- as in 20270102170000), recompute seo_indexable, and withdraw unread photo
-- notices.

CREATE OR REPLACE FUNCTION public.pro_profile_is_indexable(p_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_has_trade boolean := false;
  v_has_area boolean := false;
BEGIN
  SELECT id, is_listed, verification_status, allow_search_indexing, bio, category_id, service_area_text
    INTO v_row
    FROM public.pro_profiles
   WHERE id = p_profile_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF COALESCE(v_row.is_listed, false) = false
     OR v_row.verification_status <> 'verified'
     OR COALESCE(v_row.allow_search_indexing, true) = false
     OR length(btrim(coalesce(v_row.bio, ''))) < 15 THEN
    RETURN false;
  END IF;

  v_has_trade := (v_row.category_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM public.pro_profile_services s WHERE s.profile_id = v_row.id);

  v_has_area := (btrim(coalesce(v_row.service_area_text, '')) <> '')
    OR EXISTS (SELECT 1 FROM public.pro_profile_locations l WHERE l.profile_id = v_row.id);

  RETURN v_has_trade AND v_has_area;
END;
$$;

CREATE OR REPLACE FUNCTION public.pro_profiles_auto_seo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_trade boolean := false;
  v_has_area boolean := false;
  v_trade text := null;
  v_city text := null;
  v_state text := null;
  v_name text;
BEGIN
  v_has_trade := (NEW.category_id IS NOT NULL)
    OR (TG_OP = 'UPDATE' AND EXISTS (
      SELECT 1 FROM public.pro_profile_services s WHERE s.profile_id = NEW.id
    ));

  v_has_area := (btrim(coalesce(NEW.service_area_text, '')) <> '')
    OR (TG_OP = 'UPDATE' AND EXISTS (
      SELECT 1 FROM public.pro_profile_locations l WHERE l.profile_id = NEW.id
    ));

  NEW.seo_indexable := (
    COALESCE(NEW.is_listed, false) = true
    AND NEW.verification_status = 'verified'
    AND COALESCE(NEW.allow_search_indexing, true) = true
    AND length(btrim(coalesce(NEW.bio, ''))) >= 15
    AND v_has_trade
    AND v_has_area
  );

  IF NEW.category_id IS NOT NULL THEN
    SELECT c.name INTO v_trade
      FROM public.pro_categories c
     WHERE c.id = NEW.category_id;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT l.city, l.state
      INTO v_city, v_state
      FROM public.pro_profile_locations pl
      JOIN public.pro_locations l ON l.id = pl.location_id
     WHERE pl.profile_id = NEW.id
     ORDER BY l.city ASC
     LIMIT 1;
  END IF;

  IF v_city IS NULL AND btrim(coalesce(NEW.service_area_text, '')) <> '' THEN
    v_city := btrim(NEW.service_area_text);
  END IF;

  v_name := COALESCE(NULLIF(btrim(NEW.business_name), ''), NEW.display_name);

  IF NEW.seo_title IS NULL OR btrim(NEW.seo_title) = '' THEN
    NEW.seo_title := public.pro_build_seo_title(v_name, v_trade, v_city);
  END IF;

  IF NEW.seo_description IS NULL OR btrim(NEW.seo_description) = '' THEN
    NEW.seo_description := public.pro_build_seo_description(
      NEW.bio,
      v_name,
      v_trade,
      v_city,
      v_state,
      NEW.years_experience,
      (NEW.verification_status = 'verified')
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.pro_profiles_notify_indexnow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_should_ping boolean := false;
BEGIN
  IF COALESCE(NEW.seo_indexable, false) = true
     AND COALESCE(NEW.is_listed, false) = true
     AND NEW.verification_status = 'verified'
     AND COALESCE(NEW.allow_search_indexing, true) = true
     AND btrim(coalesce(NEW.slug, '')) <> '' THEN
    IF TG_OP = 'INSERT' THEN
      v_should_ping := true;
    ELSIF TG_OP = 'UPDATE' THEN
      v_should_ping := (
        OLD.seo_indexable IS DISTINCT FROM NEW.seo_indexable
        OR OLD.verification_status IS DISTINCT FROM NEW.verification_status
        OR OLD.is_listed IS DISTINCT FROM NEW.is_listed
        OR OLD.allow_search_indexing IS DISTINCT FROM NEW.allow_search_indexing
        OR OLD.business_name IS DISTINCT FROM NEW.business_name
        OR OLD.display_name IS DISTINCT FROM NEW.display_name
        OR OLD.bio IS DISTINCT FROM NEW.bio
        OR OLD.category_id IS DISTINCT FROM NEW.category_id
        OR OLD.service_area_text IS DISTINCT FROM NEW.service_area_text
        OR OLD.slug IS DISTINCT FROM NEW.slug
      );
    END IF;
  END IF;

  IF v_should_ping THEN
    PERFORM public.marketplace_dispatch_indexnow('/pro-connect/' || NEW.slug || '/');
  END IF;

  RETURN NEW;
END;
$$;

UPDATE public.pro_profiles
   SET seo_indexable = public.pro_profile_is_indexable(id)
 WHERE seo_indexable IS DISTINCT FROM public.pro_profile_is_indexable(id);

DELETE FROM public.user_notifications
 WHERE dedupe_key = 'pro-profile-photo-required' AND read_at IS NULL;

DROP FUNCTION IF EXISTS public.pro_profile_has_photo(text);
