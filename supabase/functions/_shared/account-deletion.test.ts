// Unit tests for the shared account-deletion handler.
// Gates: method/auth honesty (401 without a session), the typed DELETE
// confirmation, administrators refused, and the two outcomes the law allows —
// a clean delete, and a close-and-strip when records must be kept.
import { handleAccountDeletion } from "./account-deletion.ts";
import {
  givenRows,
  givenUser,
  givenRpc,
  req,
  resetCapture,
  authHooks,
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
