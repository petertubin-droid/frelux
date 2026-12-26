// =========================================================
// Self-service account deletion, effective immediately.
//
// The project sits at the Free plan's ceiling of 100 edge functions, so this
// handler has no function of its own: the client-identity function (JWT
// required, POST only) routes `action: "account_delete"` here. That is the
// same slot-sharing this project used when client-identity itself lived
// inside paystack-verify.
//
// The signed-in person confirms in My Profile (typing DELETE); deletion then
// happens at once. There is no email round trip and no waiting period.
//
// - No orders, contracts or verification history: the auth user is deleted,
//   and everything linked to it goes with it (admin_delete_account, one
//   transaction, one audit row).
// - With that history (records the law requires us to keep): sign-in is
//   closed for good straight away, the email and profile details are erased,
//   and the kept records stay with an anonymous account.
// - Administrator accounts are refused; another administrator must remove them.
// =========================================================
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CONFIRM_WORD = "DELETE";

/** Same shape the client-identity router answers with. */
export interface DeletionResult {
  status: number;
  body: Record<string, unknown>;
}

const fail = (message: string, status: number): DeletionResult => ({
  status,
  body: { error: message },
});

export async function handleAccountDeletion(
  req: Request,
  body: Record<string, unknown>,
): Promise<DeletionResult> {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey)
      return fail("Account deletion is not configured.", 500);

    const token = (req.headers.get("Authorization") ?? "").replace(
      /^Bearer\s+/i,
      "",
    );
    if (!token) return fail("Sign in to delete your account.", 401);

    if (String(body?.confirm ?? "").trim() !== CONFIRM_WORD)
      return fail(`Type ${CONFIRM_WORD} to confirm.`, 400);

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } =
      await admin.auth.getUser(token);
    if (authError || !authData.user)
      return fail("Your session has expired. Sign in again.", 401);
    const userId = authData.user.id;

    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.role === "admin" || profile?.role === "super_admin")
      return fail(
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
      if (!rpcError) return { status: 200, body: { ok: true, mode: "deleted" } };
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (!error)
        return { status: 200, body: { ok: true, mode: "deleted" } };
      // Something still references the account: fall through and close it.
      console.error("[account-deletion] delete failed", rpcError, error);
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
      return fail(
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
    return { status: 200, body: { ok: true, mode: "closed" } };
  } catch (error) {
    console.error("[account-deletion] request failed", error);
    return fail("Account deletion failed. Please try again.", 500);
  }
}
