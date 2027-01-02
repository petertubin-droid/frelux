/**
 * Terms of Service acceptance.
 *
 * Every signed-in user must have accepted the current TERMS_VERSION. Bump it
 * (and TERMS_CHANGES) whenever the Terms or Privacy Policy change materially:
 * everyone is then asked to accept again, the way large platforms do.
 *
 * Acceptance is stored in public.terms_acceptances. Until that migration is
 * applied the record is kept on the device, so nobody is locked out.
 */
import { supabase } from "@/lib/supabase";

export const TERMS_VERSION = "2027-01-02";
export const TERMS_UPDATED_LABEL = "2 January 2027";
export const TERMS_CHANGES: readonly string[] = [
  "Pro Connect professionals must have a profile photo. It is required when you register, it is public, and a profile without one is not offered to search engines.",
  "Why we ask for your mobile number, country and, for client accounts, your NIN, and how that information is protected.",
  "You can delete your account yourself, immediately, from My Profile.",
  "You must give your own true details. Accounts using someone else's identity can be closed.",
];

const LOCAL_PREFIX = "frelux_terms_accepted:";
const PENDING_KEY = "frelux_terms_pending";

/** Paths where the acceptance prompt must not cover the page. */
const EXEMPT =
  /(^|\/)(terms|privacy-policy|cookie-policy|data-request|login|register|complete-registration|auth|reset-password)(\/|$)/;

export function isTermsExemptPath(pathname: string): boolean {
  return EXEMPT.test(pathname);
}

function localKey(userId: string) {
  return `${LOCAL_PREFIX}${userId}`;
}

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage blocked: the server record is the one that counts
  }
}

/** The table is not deployed yet (PostgREST / Postgres "missing relation"). */
function tableMissing(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/terms_acceptances/.test(error.message ?? "") &&
      /not (exist|find)|schema cache/i.test(error.message ?? ""))
  );
}

export type AcceptanceState = "accepted" | "required" | "unknown";

/**
 * Has this user accepted the current terms? "unknown" means the check itself
 * failed (offline, outage): callers should not block the user over that.
 */
export async function checkTermsAcceptance(
  userId: string,
): Promise<AcceptanceState> {
  if (readLocal(localKey(userId)) === TERMS_VERSION) return "accepted";
  try {
    const { data, error } = await supabase
      .from("terms_acceptances")
      .select("terms_version")
      .eq("user_id", userId)
      .eq("terms_version", TERMS_VERSION)
      .maybeSingle();
    if (error) return tableMissing(error) ? "required" : "unknown";
    if (data) {
      writeLocal(localKey(userId), TERMS_VERSION);
      return "accepted";
    }
    return "required";
  } catch {
    return "unknown";
  }
}

export type RecordResult = { ok: true } | { ok: false; message: string };

/** Save the user's acceptance of the current version. */
export async function recordTermsAcceptance(
  userId: string,
): Promise<RecordResult> {
  try {
    const { error } = await supabase.from("terms_acceptances").upsert(
      {
        user_id: userId,
        terms_version: TERMS_VERSION,
        user_agent:
          typeof navigator !== "undefined"
            ? navigator.userAgent.slice(0, 500)
            : null,
      },
      { onConflict: "user_id,terms_version", ignoreDuplicates: true },
    );
    if (error && !tableMissing(error)) {
      return {
        ok: false,
        message:
          "Your acceptance couldn't be saved. Check your connection and try again.",
      };
    }
    writeLocal(localKey(userId), TERMS_VERSION);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        "Your acceptance couldn't be saved. Check your connection and try again.",
    };
  }
}

/**
 * Sign-up by email happens before the account can be used (the email must be
 * confirmed first), so the tick is remembered here and saved on first sign-in.
 */
export function rememberPendingAcceptance(email: string) {
  writeLocal(
    PENDING_KEY,
    JSON.stringify({
      email: email.trim().toLowerCase(),
      version: TERMS_VERSION,
    }),
  );
}

export function takePendingAcceptance(
  email: string | null | undefined,
): boolean {
  const raw = readLocal(PENDING_KEY);
  if (!raw || !email) return false;
  try {
    const pending = JSON.parse(raw) as { email?: string; version?: string };
    if (
      pending.email === email.trim().toLowerCase() &&
      pending.version === TERMS_VERSION
    ) {
      writeLocal(PENDING_KEY, null);
      return true;
    }
  } catch {
    writeLocal(PENDING_KEY, null);
  }
  return false;
}
