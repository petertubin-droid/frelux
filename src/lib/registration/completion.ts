/**
 * Finishing a registration the provider could not complete.
 *
 * A Google signup is a consent screen FRELUX does not control: the account
 * exists before anyone can ask for a phone number or a country, so
 * handle_new_user() writes the profile with registration_completed = false.
 * This module is the app half of that decision:
 *
 *  - needsRegistrationCompletion() says whether the signed-in account is one of
 *    those, so the router can hold it on /complete-registration;
 *  - completeRegistration() calls the database RPC, which validates the same
 *    rules an email signup is held to (an active country, a mobile number, and
 *    for a client an identity document) and is the only thing that can flip the
 *    flag.
 *
 * Nothing here decides on its own that a registration is finished: the answer
 * is the RPC's, and the page reports what the database said.
 */
import type { DbProfile } from "@/types/database";
import { getSupabase } from "@/lib/supabase-lazy";

export interface CompletionInput {
  phone: string;
  countryCode: string;
  identityType?: string;
  identityNumber?: string;
}

export interface CompletionResult {
  ok: boolean;
  message: string;
}

/**
 * True only for an account the database marked unfinished. A profile that has
 * not loaded, or an older row without the column, is treated as finished: this
 * must never lock an existing user out of a site they have been using.
 */
export function needsRegistrationCompletion(
  profile: Pick<DbProfile, "registration_completed"> | null | undefined,
): boolean {
  return profile?.registration_completed === false;
}

/** Pages that stay reachable while a registration is unfinished. */
export const COMPLETION_EXEMPT_PATHS = [
  "/complete-registration",
  "/login",
  "/register",
  "/admin-login",
  "/logout",
  "/forgot-password",
  "/reset-password",
] as const;

/**
 * Whether the router should replace this page with the completion page: an
 * unfinished registration may reach the completion page and the ways out of a
 * wrong account, and nothing else.
 */
export function shouldHoldForCompletion(
  pathname: string,
  profile: Pick<DbProfile, "registration_completed"> | null | undefined,
): boolean {
  if (!needsRegistrationCompletion(profile)) return false;
  return !COMPLETION_EXEMPT_PATHS.some(
    (exempt) => pathname === exempt || pathname.startsWith(`${exempt}/`),
  );
}

/** Whether this account type has to present an identity document. */
export function identityRequiredFor(
  accountType: DbProfile["account_type"] | null | undefined,
): boolean {
  return accountType === "client";
}

/** The RPC's answer, normalised for the page. */
export async function completeRegistration(
  input: CompletionInput,
): Promise<CompletionResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("complete_registration", {
    p_phone: input.phone,
    p_country_code: input.countryCode,
    p_identity_type: input.identityType ?? null,
    p_identity_number: input.identityNumber ?? null,
  });

  if (error) {
    return {
      ok: false,
      message:
        "We couldn't save your registration. Check your connection and try again.",
    };
  }

  // The function returns a one-row table: (success, message).
  const row = (Array.isArray(data) ? data[0] : data) as
    | { success?: boolean; message?: string }
    | null;
  if (!row) {
    return { ok: false, message: "The registration was not saved." };
  }
  return {
    ok: row.success === true,
    message: row.message || (row.success ? "Registration complete" : "Failed"),
  };
}
