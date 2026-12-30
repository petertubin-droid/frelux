// Unit tests for the shared account-deletion handler.
// Gates: method/auth honesty (401 without a session), the typed DELETE
// confirmation, administrators refused, and the two outcomes the law allows —
// a clean delete, and a close-and-strip when records must be kept.
import { handleAccountDeletion, removeUserFiles } from "./account-deletion.ts";
import {
  givenRows,
  givenUser,
  givenRpc,
  req,
  resetCapture,
  authHooks,
  givenStorage,
  storageFixtures,
  storageRemoved,
  makeMockClient,
  tableFixtures,
} from "./testing/harness.ts";
import { beforeEach, describe, expect, it } from "vitest";

const USER_ID = "33333333-3333-4333-8333-333333333333";
const AUTH = { Authorization: "Bearer user-jwt" };

function call(
  body: Record<string, unknown> = { action: "account_delete", confirm: "DELETE" },
  headers: Record<string, string> = AUTH,
) {
  return handleAccountDeletion(req("POST", "/", body, headers), body);
}

beforeEach(() => {
  resetCapture();
  givenUser({ id: USER_ID, email: "someone@test.local" });
  givenRows("profiles", [
    { id: USER_ID, email: "someone@test.local", role: "client" },
  ]);
});

describe("account deletion", () => {
  it("refuses a caller with no session", async () => {
    const body = { action: "account_delete", confirm: "DELETE" };
    const res = await handleAccountDeletion(req("POST", "/", body, {}), body);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Sign in to delete your account.");
  });

  it("refuses a token the auth server does not know", async () => {
    authHooks.getUser = () => ({ data: { user: null } });
    const res = await call();
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Your session has expired. Sign in again.");
  });

  it("needs the word DELETE typed, not a bare request", async () => {
    const res = await call({ action: "account_delete", confirm: "delete me" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Type DELETE to confirm.");
  });

  it("never deletes an administrator from here", async () => {
    givenRows("profiles", [{ id: USER_ID, role: "admin" }]);
    const res = await call();
    expect(res.status).toBe(403);
    expect(String(res.body.error)).toContain("Administrator accounts");
  });

  it("deletes the account outright when there is no history to keep", async () => {
    const deleted: string[] = [];
    givenRpc("admin_account_has_history", () => ({ data: false, error: null }));
    givenRpc("admin_delete_account", () => ({
      data: { deleted: true },
      error: null,
    }));
    authHooks.deleteUser = (id) => {
      deleted.push(id);
      return { error: null };
    };
    const res = await call();
    expect(res).toEqual({ status: 200, body: { ok: true, mode: "deleted" } });
    expect(deleted).toEqual([]); // the RPC already removed it
  });

  it("closes and strips the account when legal records must be kept", async () => {
    const updates: Array<{ id: string; attrs: any }> = [];
    givenRpc("admin_account_has_history", () => ({ data: true, error: null }));
    authHooks.updateUserById = (id, attrs) => {
      updates.push({ id, attrs });
      return { data: { user: { id } }, error: null };
    };
    const res = await call();
    expect(res).toEqual({ status: 200, body: { ok: true, mode: "closed" } });
    expect(updates).toHaveLength(1);
    expect(updates[0].attrs.email).toBe(
      `deleted-${USER_ID}@deleted.invalid`,
    );
    expect(updates[0].attrs.ban_duration).toBe("876000h");
  });

  it("erases NIN, government ID, location and contact details from a closed account", async () => {
    givenRows("profiles", [
      {
        id: USER_ID,
        email: "someone@test.local",
        role: "client",
        full_name: "Ada Obi",
        avatar_url: "https://cdn.test/ada.png",
        phone: "+2348012345678",
        location: "Lekki, Lagos",
        country_code: "NG",
        nin_number: "12345678901",
        government_id_type: "international_passport",
        government_id_number: "A01234567",
      },
    ]);
    givenRows("pro_profiles", [
      {
        id: "pro-1",
        user_id: USER_ID,
        display_name: "Ada Builds",
        business_name: "Ada Builds Ltd",
        contact_phone: "+2348012345678",
        mobile_number: "+2348012345678",
        website_url: "https://ada.test",
        nin_number: "12345678901",
        is_listed: true,
        contact_phone_public: true,
      },
      { id: "pro-2", user_id: "someone-else", display_name: "Kept", is_listed: true },
    ]);
    givenRpc("admin_account_has_history", () => ({ data: true, error: null }));
    const res = await call();
    expect(res.body.mode).toBe("closed");
    const profile = tableFixtures.get("profiles")!.find((r) => r.id === USER_ID);
    expect(profile).toMatchObject({
      email: `deleted-${USER_ID}@deleted.invalid`,
      full_name: "",
      avatar_url: "",
      phone: "",
      location: "",
      nin_number: "",
      government_id_type: "",
      government_id_number: "",
      role: "client",
    });
    expect(JSON.stringify(profile)).not.toContain("12345678901");
    expect(JSON.stringify(profile)).not.toContain("A01234567");
    const pros = tableFixtures.get("pro_profiles")!;
    expect(pros.find((r) => r.id === "pro-1")).toMatchObject({
      display_name: "Deleted account",
      business_name: null,
      contact_phone: null,
      mobile_number: null,
      website_url: null,
      nin_number: null,
      is_listed: false,
      contact_phone_public: false,
    });
    // Nobody else's listing is touched.
    expect(pros.find((r) => r.id === "pro-2")).toMatchObject({
      display_name: "Kept",
      is_listed: true,
    });
  });

  it("says nothing was changed when closing the account fails", async () => {
    givenRpc("admin_account_has_history", () => ({ data: true, error: null }));
    authHooks.updateUserById = () => ({
      error: { message: "goTrue said no" },
    });
    const res = await call();
    expect(res.status).toBe(500);
    expect(res.body.error).toBe(
      "Your account could not be deleted. Nothing was changed; please try again.",
    );
  });
});

describe("account deletion removes the person's uploaded files", () => {
  const OTHER = "44444444-4444-4444-8444-444444444444";
  const seed = () => {
    givenStorage("avatars", [`${USER_ID}/avatar-1.png`, `${OTHER}/avatar-2.png`]);
    givenStorage("project-evidence", [
      `${USER_ID}/order-1/0.jpg`,
      `${USER_ID}/order-1/1.jpg`,
      `${OTHER}/order-9/0.jpg`,
    ]);
    givenStorage("media", ["site/hero.jpg"]);
  };

  it("full delete removes every file in the person's own folders, nothing else", async () => {
    seed();
    givenRpc("admin_account_has_history", () => ({ data: false, error: null }));
    givenRpc("admin_delete_account", () => ({ data: { deleted: true }, error: null }));
    const res = await call();
    expect(res.body.mode).toBe("deleted");
    expect(storageFixtures.get("avatars")).toEqual([`${OTHER}/avatar-2.png`]);
    expect(storageFixtures.get("project-evidence")).toEqual([`${OTHER}/order-9/0.jpg`]);
    expect(storageFixtures.get("media")).toEqual(["site/hero.jpg"]);
  });

  it("when records must be kept, only the profile photo goes; evidence stays", async () => {
    seed();
    givenRpc("admin_account_has_history", () => ({ data: true, error: null }));
    const res = await call();
    expect(res.body.mode).toBe("closed");
    expect(storageFixtures.get("avatars")).toEqual([`${OTHER}/avatar-2.png`]);
    expect(storageFixtures.get("project-evidence")).toHaveLength(3);
    expect(storageRemoved.every((r) => r.bucket === "avatars")).toBe(true);
  });

  it("a storage failure never fails the deletion", async () => {
    seed();
    givenRpc("admin_account_has_history", () => ({ data: false, error: null }));
    givenRpc("admin_delete_account", () => ({ data: { deleted: true }, error: null }));
    const res = await handleAccountDeletion(
      req("POST", "/", { confirm: "DELETE" }, AUTH),
      { confirm: "DELETE" },
    );
    expect(res.status).toBe(200);
    const broken = {
      listBuckets: async () => {
        throw new Error("storage down");
      },
    } as unknown as Parameters<typeof removeUserFiles>[0];
    await expect(removeUserFiles(broken, USER_ID)).resolves.toBe(0);
  });

  it("refuses a malformed user id rather than touching a wider folder", async () => {
    seed();
    const storage = makeMockClient().storage;
    expect(await removeUserFiles(storage, "")).toBe(0);
    expect(await removeUserFiles(storage, "../")).toBe(0);
    expect(storageRemoved).toEqual([]);
  });
});
