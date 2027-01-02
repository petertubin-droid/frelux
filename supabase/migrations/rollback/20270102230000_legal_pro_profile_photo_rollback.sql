-- Rollback for 20270102230000_legal_pro_profile_photo.sql: removes the
-- "Profile photo requirement." paragraph from the published Terms and
-- Privacy Policy. The "Last Updated" label is left as it is.
UPDATE public.legal_pages
   SET content = regexp_replace(content, E'\n\nProfile photo requirement\\.[^\n]*', '', 'g')
 WHERE slug IN ('terms', 'privacy-policy')
   AND position('Profile photo requirement.' IN content) > 0;
