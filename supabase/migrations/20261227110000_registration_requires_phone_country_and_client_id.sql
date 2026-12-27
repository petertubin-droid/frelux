-- =========================================================
-- Registration: phone and country for everyone, NIN for clients
--
-- The admin user list showed what was wrong: accounts with no mobile number
-- and no country, and not one account with an identity document. Two holes let
-- that happen.
--
-- 1. handle_new_user() only demanded a phone number and a country when the
--    provider was 'email'. A Google signup is a provider FRELUX does not
--    control, so it arrived with neither, and the trigger wrote the profile
--    anyway. Every account created since has been usable with no way to reach
--    the person and no idea which market they are in.
--
--    A Google signup cannot be asked for a phone number before it exists: the
--    consent screen is Google's. So the profile is created unfinished
--    (registration_completed = false) and the app sends that person to
--    Complete registration, where complete_registration() is the only thing
--    that can finish it. An account that never finishes cannot be used, which
--    is what "no registration without a phone number and a country" means for a
--    path that cannot be blocked at INSERT.
--
--    Accounts that already exist are left alone: registration_completed
--    defaults to true, so nobody is locked out of a profile they have been
--    using.
--
-- 2. A government ID was optional for everyone, so a client account could be
--    created with no identity at all. It is now required for a client and
--    still optional for a pro worker, who is asked for it later to earn the
--    FRELUX Verified badge (the Pro Connect identity request already does the
--    approving).
--
-- Also fixed here: the trigger refused 'international_passport', which is the
-- value the registration form has always sent for a passport. Every
-- international signup that chose a passport died on submit with
-- "Unsupported government ID type". Both spellings are accepted now.
-- =========================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS registration_completed boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.profiles.registration_completed IS
  'False for an account created by an OAuth provider that could not supply a phone number and country (e.g. Google). complete_registration() sets it true. Existing rows default to true so nobody is locked out.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_marketplace_id text;
  requested_account_type text;
  requested_phone text;
  requested_country_code text;
  requested_full_name text;
  requested_location text;
  requested_nin text;
  requested_govt_id_type text;
  requested_govt_id_number text;
  signup_provider text;
  registration_is_complete boolean := true;
BEGIN
  signup_provider := COALESCE(NEW.raw_app_meta_data ->> 'provider', 'email');

  IF signup_provider = 'email' THEN
    IF COALESCE(BTRIM(NEW.raw_user_meta_data ->> 'phone'), '') !~ '[0-9]{7,}' THEN
      RAISE EXCEPTION 'A valid mobile number is required to create an account.';
    END IF;
    -- The supported markets live in a table, not in this function: adding a
    -- country is one row, and src/lib/international/countries.ts is held in
    -- step with it by src/lib/__tests__/auth-signup-trigger.test.ts.
    IF NOT EXISTS (
      SELECT 1
      FROM public.registration_countries rc
      WHERE rc.code = COALESCE(UPPER(BTRIM(NEW.raw_user_meta_data ->> 'country_code')), '')
        AND rc.is_active
    ) THEN
      RAISE EXCEPTION 'A valid ISO country code is required to create an account.';
    END IF;
  ELSE
    -- An OAuth provider hands FRELUX an email address and nothing else. The
    -- profile is created unfinished rather than refused, because a refusal at
    -- this point is a Google consent screen that ends in "Database error
    -- saving new user" with no way for the person to give us the two fields.
    registration_is_complete := false;
  END IF;

  requested_account_type := CASE
    WHEN NEW.raw_user_meta_data ->> 'account_type' IN ('client', 'pro_worker')
      THEN NEW.raw_user_meta_data ->> 'account_type'
    ELSE 'client'
  END;

  requested_phone := COALESCE(NEW.raw_user_meta_data ->> 'phone', '');
  requested_country_code := UPPER(COALESCE(NEW.raw_user_meta_data ->> 'country_code', ''));
  requested_full_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', '');
  requested_location := COALESCE(NEW.raw_user_meta_data ->> 'location', '');
  requested_nin := COALESCE(NEW.raw_user_meta_data ->> 'nin_number', '');
  requested_govt_id_type := LOWER(COALESCE(NEW.raw_user_meta_data ->> 'government_id_type', ''));
  requested_govt_id_number := BTRIM(COALESCE(NEW.raw_user_meta_data ->> 'government_id_number', ''));

  -- If Nigerian account and NIN is passed, validate or standardize
  IF requested_country_code = 'NG' AND requested_nin = '' AND requested_govt_id_number <> '' THEN
    requested_nin := requested_govt_id_number;
  END IF;

  -- Identity rules. The form checks these too, and the admin edge function
  -- returns a clean 400, but the trigger is the one path every signup passes
  -- through, including a direct call to the auth API.
  IF requested_country_code = 'NG' THEN
    requested_nin := regexp_replace(requested_nin, '\D', '', 'g');
    IF requested_nin <> '' AND requested_nin !~ '^[0-9]{11}$' THEN
      RAISE EXCEPTION 'A Nigerian NIN must be exactly 11 digits.';
    END IF;
  ELSE
    -- A NIN belongs to a Nigerian account; keeping one on any other country
    -- would be a secret with no meaning attached.
    requested_nin := '';
  END IF;

  -- 'international_passport' is what the form sends; 'passport' is what the
  -- Pro Connect RPC and older rows use. Accepting only one of them is a signup
  -- that dies on submit.
  IF requested_govt_id_type <> '' AND requested_govt_id_type NOT IN
    ('national_id', 'international_passport', 'passport', 'drivers_license', 'voters_card', 'tax_id') THEN
    RAISE EXCEPTION 'Unsupported government ID type.';
  END IF;

  -- A client account is the account that hires and pays: it must carry an
  -- identity from the start. A pro worker may register without one and is
  -- asked for it later, when they want the FRELUX Verified badge.
  IF registration_is_complete AND requested_account_type = 'client' THEN
    IF requested_country_code = 'NG' AND requested_nin = '' THEN
      RAISE EXCEPTION 'A client account needs the 11-digit NIN.';
    END IF;
    IF requested_country_code <> 'NG' AND requested_govt_id_number = '' THEN
      RAISE EXCEPTION 'A client account needs a government-issued ID number.';
    END IF;
  END IF;

  LOOP
    new_marketplace_id := 'FRLX-' ||
      upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 4)) || '-' ||
      upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 4));
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE marketplace_id = new_marketplace_id
    );
  END LOOP;

  INSERT INTO public.profiles (
    id,
    email,
    role,
    account_type,
    marketplace_id,
    phone,
    country_code,
    full_name,
    location,
    nin_number,
    government_id_type,
    government_id_number,
    registration_completed
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    'user',
    requested_account_type,
    new_marketplace_id,
    requested_phone,
    requested_country_code,
    requested_full_name,
    requested_location,
    requested_nin,
    requested_govt_id_type,
    requested_govt_id_number,
    registration_is_complete
  )
  ON CONFLICT (id) DO UPDATE
    SET phone = CASE WHEN public.profiles.phone = '' AND requested_phone <> '' THEN requested_phone ELSE public.profiles.phone END,
        country_code = CASE WHEN (public.profiles.country_code IS NULL OR public.profiles.country_code = '') AND requested_country_code <> '' THEN requested_country_code ELSE public.profiles.country_code END,
        full_name = CASE WHEN public.profiles.full_name = '' AND requested_full_name <> '' THEN requested_full_name ELSE public.profiles.full_name END,
        location = CASE WHEN (public.profiles.location IS NULL OR public.profiles.location = '') AND requested_location <> '' THEN requested_location ELSE public.profiles.location END,
        nin_number = CASE WHEN (public.profiles.nin_number IS NULL OR public.profiles.nin_number = '') AND requested_nin <> '' THEN requested_nin ELSE public.profiles.nin_number END,
        government_id_type = CASE WHEN (public.profiles.government_id_type IS NULL OR public.profiles.government_id_type = '') AND requested_govt_id_type <> '' THEN requested_govt_id_type ELSE public.profiles.government_id_type END,
        government_id_number = CASE WHEN (public.profiles.government_id_number IS NULL OR public.profiles.government_id_number = '') AND requested_govt_id_number <> '' THEN requested_govt_id_number ELSE public.profiles.government_id_number END,
        registration_completed = public.profiles.registration_completed OR registration_is_complete;

  RETURN NEW;
END;
$$;

-- =========================================================
-- complete_registration(): finish an account the provider left unfinished
--
-- The only way a profile with registration_completed = false becomes usable.
-- It validates exactly what handle_new_user() validates for an email signup, so
-- a Google account cannot end up with a weaker profile than a form signup. A
-- client must present an identity here too; a pro worker may leave it out and
-- add it later (the same call works for that, or the Pro Connect identity
-- request for the verified badge).
-- =========================================================
CREATE OR REPLACE FUNCTION public.complete_registration(
  p_phone text,
  p_country_code text,
  p_identity_type text DEFAULT NULL,
  p_identity_number text DEFAULT NULL
)
RETURNS TABLE(success boolean, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_phone text := BTRIM(COALESCE(p_phone, ''));
  v_country text := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_type text := LOWER(BTRIM(COALESCE(p_identity_type, '')));
  v_number text := BTRIM(COALESCE(p_identity_number, ''));
  v_account_type text;
  v_nin text := '';
  v_govt_number text := '';
BEGIN
  IF v_user IS NULL THEN
    RETURN QUERY SELECT false, 'Authentication required'::text;
    RETURN;
  END IF;

  IF v_phone !~ '^\+?[0-9]{7,15}$' THEN
    RETURN QUERY SELECT false, 'Enter a valid mobile number with its country dial code.'::text;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.registration_countries rc
    WHERE rc.code = v_country
      AND rc.is_active
  ) THEN
    RETURN QUERY SELECT false, 'Select the country you are registering from.'::text;
    RETURN;
  END IF;

  SELECT p.account_type INTO v_account_type
  FROM public.profiles p
  WHERE p.id = v_user;

  IF v_account_type IS NULL THEN
    RETURN QUERY SELECT false, 'No profile found for this account.'::text;
    RETURN;
  END IF;

  IF v_type <> '' AND v_type NOT IN
    ('national_id', 'international_passport', 'passport', 'drivers_license', 'voters_card', 'tax_id') THEN
    RETURN QUERY SELECT false, 'Unsupported government ID type.'::text;
    RETURN;
  END IF;

  IF v_country = 'NG' THEN
    IF v_type = '' THEN
      v_type := 'national_id';
    END IF;
    IF v_type = 'national_id' THEN
      v_nin := regexp_replace(v_number, '\D', '', 'g');
      IF v_nin <> '' AND v_nin !~ '^[0-9]{11}$' THEN
        RETURN QUERY SELECT false, 'A Nigerian NIN must be exactly 11 digits.'::text;
        RETURN;
      END IF;
      v_govt_number := v_nin;
    ELSE
      v_govt_number := v_number;
    END IF;
  ELSE
    v_govt_number := v_number;
  END IF;

  IF v_govt_number <> '' AND v_govt_number !~ '^[A-Za-z0-9-]{5,24}$' THEN
    RETURN QUERY SELECT false, 'Enter a valid document number (5 to 24 letters or digits).'::text;
    RETURN;
  END IF;

  IF v_account_type = 'client' THEN
    IF v_country = 'NG' AND COALESCE(v_nin, '') = '' THEN
      RETURN QUERY SELECT false, 'A client account needs the 11-digit NIN.'::text;
      RETURN;
    END IF;
    IF v_country <> 'NG' AND v_govt_number = '' THEN
      RETURN QUERY SELECT false, 'A client account needs a government-issued ID number.'::text;
      RETURN;
    END IF;
  END IF;

  UPDATE public.profiles
  SET phone = v_phone,
      country_code = v_country,
      nin_number = CASE
        WHEN v_country = 'NG' AND v_type = 'national_id' THEN v_nin
        ELSE nin_number
      END,
      government_id_type = CASE
        WHEN v_type <> '' THEN v_type
        ELSE government_id_type
      END,
      government_id_number = CASE
        WHEN v_govt_number <> '' THEN v_govt_number
        ELSE government_id_number
      END,
      registration_completed = true,
      updated_at = now()
  WHERE id = v_user;

  RETURN QUERY SELECT true, 'Registration complete'::text;
END;
$$;

COMMENT ON FUNCTION public.complete_registration(text, text, text, text) IS
  'Finishes a registration created without a phone number and country (an OAuth signup). Validates the same rules as handle_new_user(): a valid country from registration_countries, a mobile number, and for a client account an identity document (11-digit NIN in Nigeria).';

GRANT EXECUTE ON FUNCTION public.complete_registration(text, text, text, text) TO authenticated;
