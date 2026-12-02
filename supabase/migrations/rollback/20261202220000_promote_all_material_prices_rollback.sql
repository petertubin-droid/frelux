-- Restore the activation and verification state recorded before promotion.
UPDATE public.estimation_prices p
   SET is_active = s.is_active,
       verification_status = s.verification_status,
       promoted_at = NULL,
       updated_at = now()
  FROM public.estimation_prices_pre_promotion s
 WHERE s.id = p.id;
