-- Automatic privacy-safe crawl visibility, thin-page gating, and IndexNow
-- notifications for current and upcoming FRELUX Pro Connect profiles.
--
-- Privacy rules:
--   * Never places personal phone numbers, WhatsApp numbers, private emails,
--     NIN numbers, exact home addresses, or user IDs into seo_title or
--     seo_description.
--   * Adds allow_search_indexing boolean so professionals can opt out of public
--     search engine indexing from their dashboard at any time.
--
-- Quality (anti-thin) threshold:
--   * is_listed = true
--   * verification_status = 'verified'
--   * allow_search_indexing = true
--   * bio is at least 15 trimmed characters
--   * has a trade (category_id or at least one pro_profile_services row)
--   * has a service area (at least one pro_profile_locations row or
--     non-empty service_area_text)

ALTER TABLE public.pro_profiles
  ADD COLUMN IF NOT EXISTS allow_search_indexing boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.pro_profiles.allow_search_indexing IS
  'Owner opt-out control for public search engine indexing. False forces seo_indexable = false.';

CREATE OR REPLACE FUNCTION public.pro_build_seo_title(
  p_name text,
  p_trade text,
  p_city text
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_name text := btrim(coalesce(p_name, ''));
  v_trade text := btrim(coalesce(p_trade, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_suffix text := ' | FRELUX';
  v_head text;
  v_candidate text;
  v_max_head int;
BEGIN
  IF v_name = '' THEN
    v_name := 'Construction Professional';
  END IF;

  v_head := v_name;
  IF v_trade <> '' THEN
    v_candidate := v_name || ': ' || v_trade;
    IF v_city <> '' THEN
      v_candidate := v_candidate || ', ' || v_city;
    END IF;
    IF length(v_candidate || v_suffix) <= 60 THEN
      RETURN v_candidate || v_suffix;
    END IF;
    v_candidate := v_name || ': ' || v_trade;
    IF length(v_candidate || v_suffix) <= 60 THEN
      RETURN v_candidate || v_suffix;
    END IF;
  END IF;

  IF v_city <> '' THEN
    v_candidate := v_name || ', ' || v_city;
    IF length(v_candidate || v_suffix) <= 60 THEN
      RETURN v_candidate || v_suffix;
    END IF;
  END IF;

  IF length(v_head || v_suffix) <= 60 THEN
    RETURN v_head || v_suffix;
  END IF;

  v_max_head := 60 - length(v_suffix) - 3;
  RETURN left(v_head, GREATEST(v_max_head, 10)) || '...' || v_suffix;
END;
$$;

CREATE OR REPLACE FUNCTION public.pro_build_seo_description(
  p_bio text,
  p_name text,
  p_trade text,
  p_city text,
  p_state text,
  p_years integer,
  p_is_verified boolean DEFAULT false
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_bio text := btrim(regexp_replace(coalesce(p_bio, ''), '[[:space:]]+', ' ', 'g'));
  v_name text := btrim(coalesce(p_name, 'Construction professional'));
  v_ver text := CASE WHEN COALESCE(p_is_verified, false) THEN 'verified ' ELSE '' END;
  v_trade text := btrim(coalesce(p_trade, ''));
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

  IF v_trade <> '' AND v_loc <> '' THEN
    v_parts := array_append(v_parts, v_name || ', ' || v_ver || v_trade || ' serving ' || v_loc || '.');
  ELSIF v_trade <> '' THEN
    v_parts := array_append(v_parts, v_name || ', ' || v_ver || v_trade || ' on FRELUX Pro Connect.');
  ELSIF v_loc <> '' THEN
    v_parts := array_append(v_parts, v_name || ', ' || v_ver || 'construction professional serving ' || v_loc || '.');
  ELSE
    v_parts := array_append(v_parts, v_name || ' on FRELUX Pro Connect.');
  END IF;

  IF p_years IS NOT NULL AND p_years > 0 THEN
    v_parts := array_append(v_parts, p_years::text || '+ years experience.');
  END IF;

  IF v_bio <> '' THEN
    v_parts := array_append(v_parts, rtrim(v_bio, '.') || '.');
  END IF;

  v_out := array_to_string(v_parts, ' ');
  IF length(v_out) < 110 THEN
    v_out := v_out || ' View trade skills, verified credentials and request a quote on FRELUX Pro Connect.';
  END IF;

  IF length(v_out) > 160 THEN
    RETURN left(v_out, 157) || '...';
  END IF;
  RETURN v_out;
END;
$$;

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

REVOKE ALL ON FUNCTION public.pro_profile_is_indexable(uuid) FROM PUBLIC, anon, authenticated;

-- BEFORE trigger on pro_profiles: enforces thin-page gating, opt-out toggle,
-- and privacy-safe default SEO title/description.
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

REVOKE ALL ON FUNCTION public.pro_profiles_auto_seo() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pro_profiles_auto_seo ON public.pro_profiles;
CREATE TRIGGER trg_pro_profiles_auto_seo
  BEFORE INSERT OR UPDATE ON public.pro_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.pro_profiles_auto_seo();

-- AFTER trigger on pro_profiles: notifies IndexNow when an eligible profile is
-- created or meaningfully updated.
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

REVOKE ALL ON FUNCTION public.pro_profiles_notify_indexnow() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pro_profiles_notify_indexnow ON public.pro_profiles;
CREATE TRIGGER trg_pro_profiles_notify_indexnow
  AFTER INSERT OR UPDATE ON public.pro_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.pro_profiles_notify_indexnow();

-- Join-table refresh trigger: adding/removing a service or location immediately
-- re-evaluates whether the parent profile qualifies for search indexing.
CREATE OR REPLACE FUNCTION public.pro_profile_refresh_seo_from_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid := COALESCE(NEW.profile_id, OLD.profile_id);
  v_next boolean;
BEGIN
  IF v_profile_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_next := public.pro_profile_is_indexable(v_profile_id);
  UPDATE public.pro_profiles
     SET seo_indexable = v_next,
         updated_at = now()
   WHERE id = v_profile_id
     AND seo_indexable IS DISTINCT FROM v_next;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.pro_profile_refresh_seo_from_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pro_svc_refresh_seo ON public.pro_profile_services;
CREATE TRIGGER trg_pro_svc_refresh_seo
  AFTER INSERT OR UPDATE OR DELETE ON public.pro_profile_services
  FOR EACH ROW
  EXECUTE FUNCTION public.pro_profile_refresh_seo_from_link();

DROP TRIGGER IF EXISTS trg_pro_loc_refresh_seo ON public.pro_profile_locations;
CREATE TRIGGER trg_pro_loc_refresh_seo
  AFTER INSERT OR UPDATE OR DELETE ON public.pro_profile_locations
  FOR EACH ROW
  EXECUTE FUNCTION public.pro_profile_refresh_seo_from_link();

-- Backfill all existing profiles so eligible verified pros carry clean
-- privacy-safe SEO metadata and thin/unverified/unlisted profiles are gated off.
UPDATE public.pro_profiles
   SET seo_indexable = public.pro_profile_is_indexable(id),
       seo_title = NULLIF(btrim(seo_title), ''),
       seo_description = NULLIF(btrim(seo_description), '');
