/**
 * Self-service account deletion, effective immediately.
 *
 * The signed-in person confirms in My Profile (typing DELETE); this function
 * then deletes the account at once. There is no email round trip and no
 * waiting period.
 *
 * - No orders, contracts or verification history: the auth user is deleted,
 *   and everything linked to it goes with it (admin_delete_account, one
 *   transaction, one audit row).
 * - With that history (records the law requires us to keep): sign-in is
 *   closed for good straight away, the email and profile details are erased,
 *   and the kept records stay with an anonymous account.
 * - Administrator accounts are refused; another administrator must remove them.
 */
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { errorResponse, handleCors, jsonResponse } from "../_shared/cors.ts";
import { serveWithCors } from "../_shared/serve.ts";

const CONFIRM_WORD = "DELETE";

serveWithCors(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey)
      return errorResponse("Account deletion is not configured.", 500);

    const token = (req.headers.get("Authorization") ?? "").replace(
      /^Bearer\s+/i,
      "",
    );
    if (!token) return errorResponse("Sign in to delete your account.", 401);

    const body = await req.json().catch(() => ({}));
    if (String(body?.confirm ?? "").trim() !== CONFIRM_WORD)
      return errorResponse(`Type ${CONFIRM_WORD} to confirm.`, 400);

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } =
      await admin.auth.getUser(token);
    if (authError || !authData.user)
      return errorResponse("Your session has expired. Sign in again.", 401);
    const userId = authData.user.id;

    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.role === "admin" || profile?.role === "super_admin")
      return errorResponse(
        "Administrator accounts can't be deleted here. Ask another administrator to remove it.",
        403,
      );

    const { data: hasHistory, error: historyError } = await admin.rpc(
      "admin_account_has_history",
      { p_user_id: userId },
    );

    if (!historyError && !hasHistory) {
      const { error: rpcError } = await admin.rpc("admin_delete_account", {
        p_user_id: userId,
        p_actor: userId,
        p_reason: "Deleted by the account holder",
      });
      if (!rpcError) return jsonResponse({ ok: true, mode: "deleted" });
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (!error) return jsonResponse({ ok: true, mode: "deleted" });
      // Something still references the account: fall through and close it.
      console.error("[delete-my-account] delete failed", rpcError, error);
    }

    // Records we must keep: close the account now and strip what identifies it.
    const { error: closeError } = await admin.auth.admin.updateUserById(
      userId,
      {
        email: `deleted-${userId}@deleted.invalid`,
        phone: "",
        ban_duration: "876000h",
        user_metadata: { deleted: true },
      },
    );
    if (closeError)
      return errorResponse(
        "Your account could not be deleted. Nothing was changed; please try again.",
        500,
      );
    await admin
      .from("profiles")
      .update({ full_name: "", avatar_url: "", phone: "" })
      .eq("id", userId);
    await admin.auth.admin.signOut(token).catch(() => undefined);
    await admin.from("admin_account_events").insert({
      user_id: userId,
      actor_id: userId,
      action: "delete",
      reason: "Deleted by the account holder; legal records kept",
    });
    return jsonResponse({ ok: true, mode: "closed" });
  } catch (error) {
    console.error("[delete-my-account] request failed", error);
    return errorResponse("Account deletion failed. Please try again.", 500);
  }
});
