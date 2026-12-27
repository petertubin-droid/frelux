/**
 * Holds an unfinished registration on the one page that can finish it.
 *
 * An account created by Google (or any OAuth provider) has no phone number and
 * no country: the consent screen is the provider's, so there is nowhere to ask
 * before the account exists. handle_new_user() therefore writes the profile
 * with registration_completed = false, and this gate is what makes that mean
 * something: every route except the completion page and the auth pages is
 * replaced by /complete-registration until the database says the registration
 * is finished.
 *
 * A profile that has not loaded, or an older row without the column, is never
 * held: this must not lock an existing user out of a site they have been using.
 */
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "@/lib/auth";
import { shouldHoldForCompletion } from "@/lib/registration/completion";

export const REGISTRATION_COMPLETION_PATH = "/complete-registration";

export default function RegistrationGate() {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user) return;
    if (!shouldHoldForCompletion(location.pathname, profile)) return;
    const next = `${location.pathname}${location.search}`;
    navigate(
      `${REGISTRATION_COMPLETION_PATH}?next=${encodeURIComponent(next)}`,
      { replace: true },
    );
  }, [loading, user, profile, location.pathname, location.search, navigate]);

  return null;
}
