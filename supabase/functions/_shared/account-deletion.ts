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
//   closed for good straight away, the email, name, phone, location and the
//   NIN / government ID number on the profile are erased, any public
//   professional listing is hidden and stripped,
//   and the kept records stay with an anonymous account.
// - Administrator accounts are refused; another administrator must remove them.
// - Uploaded files: on a full delete, every file under the person's own folder
//   (`<user id>/...`, the convention every user upload follows) is removed from
//   every bucket. When records must be kept, only the profile photo folder in
//   `avatars` is removed: other uploads there (ID documents, escrow evidence)
//   can be part of the records the law requires us to keep. Best effort: a
//   storage error never undoes or fails the account deletion itself.
// =========================================================
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CONFIRM_WORD = "DELETE";
const PAGE = 100;
const MAX_FILES = 5000;

type StorageClient = ReturnType<typeof createClient>["storage"];

/** Every object path under `<prefix>/` in one bucket (folders walked). */
async function listUnder(
  storage: StorageClient,
  bucket: string,
  prefix: string,
  out: string[],
): Promise<void> {
  for (let offset = 0; out.length < MAX_FILES; offset += PAGE) {
    const { data, error } = await storage
      .from(bucket)
      .list(prefix, { limit: PAGE, offset });
    if (error || !data?.length) return;
    for (const entry of data) {
      const path = `${prefix}/${entry.name}`;
      if (entry.id) out.push(path);
      else await listUnder(storage, bucket, path, out);
    }
    if (data.length < PAGE) return;
  }
}

/** Remove the person's own uploads. Returns how many files were removed. */
export async function removeUserFiles(
  storage: StorageClient,
  userId: string,
  onlyBuckets?: string[],
): Promise<number> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return 0;
  let removed = 0;
  try {
    let buckets = onlyBuckets;
    if (!buckets) {
      const { data, error } = await storage.listBuckets();
      if (error || !data) return 0;
      buckets = data.map((b: { id: string }) => b.id);
    }
    for (const bucket of buckets) {
      const paths: string[] = [];
      await listUnder(storage, bucket, userId, paths);
      for (let i = 0; i < paths.length; i += PAGE) {
        const chunk = paths.slice(i, i + PAGE);
        const { error } = await storage.from(bucket).remove(chunk);
        if (!error) removed += chunk.length;
      }
    }
  } catch (error) {
    console.error("[account-deletion] file clean-up failed", error);
  }
  return removed;
}

/** The placeholder address both the sign-in record and the profile get. */
export function deletedEmail(userId: string): string {
  return `deleted-${userId}@deleted.invalid`;
}

/** Profile columns a closed account keeps, with every identifier cleared. */
export function scrubbedProfile(userId: string): Record<string, string> {
  return {
    email: deletedEmail(userId),
    full_name: "",
    avatar_url: "",
    phone: "",
    location: "",
    nin_number: "",
    government_id_type: "",
    government_id_number: "",
  };
}

export const SCRUBBED_PRO_PROFILE = {
  display_name: "Deleted account",
  business_name: null,
  bio: null,
  profile_image_url: null,
  cover_image_url: null,
  contact_phone: null,
  mobile_number: null,
  website_url: null,
  nin_number: null,
  contact_email_public: false,
  contact_phone_public: false,
  is_listed: false,
} as const;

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
      if (!rpcError) {
        await removeUserFiles(admin.storage, userId);
        return { status: 200, body: { ok: true, mode: "deleted" } };
      }
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (!error) {
        await removeUserFiles(admin.storage, userId);
        return { status: 200, body: { ok: true, mode: "deleted" } };
      }
      // Something still references the account: fall through and close it.
      console.error("[account-deletion] delete failed", rpcError, error);
    }

    // Records we must keep: close the account now and strip what identifies it.
    const { error: closeError } = await admin.auth.admin.updateUserById(
      userId,
      {
        email: deletedEmail(userId),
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
    // Strip everything that identifies the person from their own profile:
    // name, photo, phone, email copy, location and the identity numbers
    // collected at sign-up (NIN / government ID). The verification history
    // the law requires is kept in its own log tables, not here.
    const { error: profileError } = await admin
      .from("profiles")
      .update(scrubbedProfile(userId))
      .eq("id", userId);
    if (profileError)
      console.error("[account-deletion] profile scrub failed", profileError);
    // A professional listing is public: take it out of the directory and
    // remove its contact details, photos and identity number.
    const { error: proError } = await admin
      .from("pro_profiles")
      .update(SCRUBBED_PRO_PROFILE)
      .eq("user_id", userId);
    if (proError)
      console.error("[account-deletion] pro profile scrub failed", proError);
    await removeUserFiles(admin.storage, userId, ["avatars"]);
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
