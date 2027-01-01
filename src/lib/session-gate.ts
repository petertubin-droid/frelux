import { supabase } from "@/lib/supabase";

/**
 * True when a visitor is signed in.
 *
 * Tables that only signed-in users may read (escrow contracts, project sites,
 * BOQ templates, the code registry overlay, market index series) answered a
 * logged-out visitor's read with a refused request (401) on every page view.
 * Readers call this first and return their empty state instead of asking.
 *
 * A client without an auth API (some test doubles) counts as signed in, so the
 * read goes ahead exactly as it did before this gate existed.
 */
export async function hasSignedInSession(): Promise<boolean> {
  const auth = (supabase as unknown as {
    auth?: { getSession?: () => Promise<{ data?: { session?: unknown } }> };
  })?.auth;
  if (typeof auth?.getSession !== "function") return true;
  try {
    const { data } = await auth.getSession();
    return Boolean(data?.session);
  } catch {
    return true;
  }
}
