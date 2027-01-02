-- Legal pages: disclose the compulsory Pro Connect profile photo
-- (migration 20270102220000) in the Terms of Service and Privacy Policy
-- that admins publish from the Legal editor. The live site shows these
-- published rows instead of the built-in copy, so the new clause has to be
-- added to them as well as to src/pages/legal/*.tsx.
--
-- Each clause goes at the end of the Pro Connect section (before the next
-- numbered heading). If an admin has renamed that heading, the clause is
-- added before the closing "By using FRELUX" paragraph, or at the end.
-- Idempotent: a page that already has the clause is left alone.

DO $$
DECLARE
  v_terms_clause text := E'Profile photo requirement. A profile photo is compulsory for every FRELUX Pro Connect professional. You must add one when you register, and existing professionals must add one to stay visible in search. It must be a real, current photo of you or your business logo that you have the right to use. Photos of other people, stock images presented as yourself, and offensive or misleading images are not allowed and may be removed. Until a profile has a photo, it is not offered to search engines. By uploading a photo you allow FRELUX to display it publicly wherever your profile appears, including search engines, for as long as your profile is live.';
  v_privacy_clause text := E'Profile photo requirement. A profile photo is required to register as a professional on FRELUX Pro Connect. Your profile photo is public: it is shown on your Pro Connect profile, in directory and search results, in messages with clients, and in the page details that search engines and AI search tools read. A profile without a photo is not offered to search engines and is not listed in our sitemap. The photo is kept in our file storage in a folder only your account can upload to; only JPG, PNG, WebP, AVIF and GIF images up to 10 MB are accepted. You can change it at any time from your Pro Connect dashboard, and it is removed when you delete your account.';
  v_label text := 'Last Updated: January 2, 2027';
  r record;
  v_clause text;
  v_anchor text;
  v_content text;
BEGIN
  FOR r IN
    SELECT id, slug, content FROM public.legal_pages
     WHERE slug IN ('terms', 'privacy-policy')
  LOOP
    CONTINUE WHEN position('Profile photo requirement.' IN r.content) > 0;
    IF r.slug = 'terms' THEN
      v_clause := v_terms_clause;
      v_anchor := E'\n\n5. User Accounts';
    ELSE
      v_clause := v_privacy_clause;
      v_anchor := E'\n\n5. Location Information';
    END IF;

    IF position(v_anchor IN r.content) > 0 THEN
      v_content := replace(r.content, v_anchor, E'\n\n' || v_clause || v_anchor);
    ELSIF position(E'\n\nBy using FRELUX' IN r.content) > 0 THEN
      v_content := regexp_replace(r.content, E'\n\nBy using FRELUX', E'\n\n' || v_clause || E'\n\nBy using FRELUX');
    ELSE
      v_content := r.content || E'\n\n' || v_clause;
    END IF;

    v_content := regexp_replace(v_content, 'Last Updated: [A-Za-z]+ [0-9]{1,2}, [0-9]{4}', v_label);

    UPDATE public.legal_pages SET content = v_content WHERE id = r.id;
  END LOOP;
END;
$$;
