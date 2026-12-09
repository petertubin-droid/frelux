// =========================================================
// ai-switch — the owner's global AI off switch, for the
// functions that are free to use and therefore do not go
// through paid-ai-guard.
//
// paid-ai-guard already honours site_settings.ai_enabled, but
// only for the functions that call it. The public chat
// assistants (ai-livechat, support-chat) are free by design,
// so they never touch that guard, and they were spending
// Gemini tokens with the switch turned off.
//
// This reads the same single setting and nothing else. It
// fails OPEN, unlike the paid guard: a settings read that
// fails must not take the site's chat offline, because the
// switch exists to stop spending, not to gate a paid right.
// =========================================================
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

export async function aiSwitchedOff(): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRole) return false;

  try {
    const admin = createClient(url, serviceRole, {
      auth: { persistSession: false },
    });
    const { data, error } = await admin
      .from("site_settings")
      .select("ai_enabled")
      .limit(1)
      .maybeSingle();
    if (error) return false;
    return data?.ai_enabled === false;
  } catch {
    return false;
  }
}
