/**
 * How the broadcast client reports failures: unreadable subscriber counts,
 * writes refused by row-level security (no error, no rows), and edge-function
 * errors whose real reason lives in the response body.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  result: { data: null, error: null } as {
    data: unknown;
    error: null | { message: string };
  },
  invoke: { data: null, error: null } as { data: unknown; error: unknown },
}));

vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "update", "delete", "order", "range"]) {
    chain[m] = () => chain;
  }
  chain.maybeSingle = () => Promise.resolve(db.result);
  chain.single = () => Promise.resolve(db.result);
  chain.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
    Promise.resolve(db.result).then(ok, ko);
  return {
    supabase: {
      from: () => chain,
      functions: { invoke: () => Promise.resolve(db.invoke) },
    },
  };
});

import {
  deleteCampaign,
  fetchSubscriberStats,
  sendCampaignNow,
  sendTestEmail,
  updateCampaign,
} from "./broadcast-client";

beforeEach(() => {
  db.result = { data: null, error: null };
  db.invoke = { data: null, error: null };
});

describe("broadcast client failures", () => {
  it("throws when the subscriber count can't be read instead of reporting zero", async () => {
    db.result = { data: null, error: { message: "permission denied" } };
    await expect(fetchSubscriberStats()).rejects.toThrow(/permission denied/);
  });

  it("treats an update that matched no row as not saved", async () => {
    db.result = { data: null, error: null };
    await expect(updateCampaign("c1", { status: "cancelled" })).rejects.toThrow(
      /not saved/i,
    );
  });

  it("treats a delete that matched no row as not deleted", async () => {
    db.result = { data: [], error: null };
    await expect(deleteCampaign("c1")).rejects.toThrow(/not deleted/i);
    db.result = { data: [{ id: "c1" }], error: null };
    await expect(deleteCampaign("c1")).resolves.toBeUndefined();
  });

  it("surfaces the server's own reason when sending fails", async () => {
    db.invoke = {
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: {
          json: async () => ({
            error: "Resend API key is not configured. Add it in Provider Keys.",
          }),
        },
      },
    };
    await expect(sendCampaignNow("c1")).rejects.toThrow(/resend api key/i);
    await expect(
      sendTestEmail({ test_email: "a@b.test", subject: "s" }),
    ).rejects.toThrow(/resend api key/i);
  });

  it("returns numbers even when there were no active subscribers", async () => {
    db.invoke = {
      data: {
        ok: true,
        sent: 0,
        failed: 0,
        message: "No active subscribers found.",
      },
      error: null,
    };
    await expect(sendCampaignNow("c1")).resolves.toEqual({
      ok: true,
      total: 0,
      successful: 0,
      failed: 0,
    });
  });
});
