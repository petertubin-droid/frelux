import { describe, it, expect, vi, afterEach } from "vitest";
import {
  isPushSupported,
  getNotificationPermission,
  getPushPublicKey,
} from "./push-notifications";

vi.mock("@/lib/integrations/provider-keys", () => ({
  resolveClientProviderKey: vi.fn(),
}));

import { resolveClientProviderKey } from "@/lib/integrations/provider-keys";

describe("push-notifications", () => {
  it("isPushSupported returns boolean", () => {
    expect(typeof isPushSupported()).toBe("boolean");
  });

  it("getNotificationPermission returns a permission string", () => {
    const perm = getNotificationPermission();
    expect(["default", "granted", "denied"]).toContain(perm);
  });

  afterEach(() => vi.clearAllMocks());

  it("reads the key the administrator stored when the build has none", async () => {
    // The deployed build has no VITE_VAPID_PUBLIC_KEY. That was the whole
    // reason no device ever subscribed: the client gave up before it asked.
    vi.mocked(resolveClientProviderKey).mockResolvedValue(
      "BKn_85zQ-xkD_wk8fGYpL1QMVc0t4Pv0_9BvHFoqWZPzQhSauJScUhCt8AHQKcflf5d-iL2lOeriPfZ2iG6ZTLM",
    );
    await expect(getPushPublicKey()).resolves.toMatch(/^BKn_85zQ/);
    expect(resolveClientProviderKey).toHaveBeenCalledWith("web-push-public");
  });

  it("is honest when no key is configured anywhere", async () => {
    vi.mocked(resolveClientProviderKey).mockResolvedValue(undefined);
    await expect(getPushPublicKey()).resolves.toBeUndefined();
  });

  it("ignores a blank stored key instead of subscribing with nothing", async () => {
    vi.mocked(resolveClientProviderKey).mockResolvedValue("   ");
    await expect(getPushPublicKey()).resolves.toBeUndefined();
  });
});
