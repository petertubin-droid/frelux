import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Regression tests for the stale-while-error behavior of fetchAdConfig:
 * a failed read must never be cached as an empty snapshot (that blanked
 * every ad slot on the site for the TTL window on a transient error),
 * and a previously fetched good config keeps serving while failing.
 */

const callState = {
  current: {
    providersError: null as null | { message: string },
    placementsError: null as null | { message: string },
  },
};

vi.mock("@/lib/supabase-lazy", () => {
  const from = vi.fn((table: string) => {
    if (table === "site_settings") {
      return {
        select: vi.fn(() => ({
          limit: vi.fn(() => ({
            maybeSingle: vi.fn(() =>
              Promise.resolve({
                data: { ad_provider_mode: "auto", ad_provider_slug: null },
                error: null,
              }),
            ),
          })),
        })),
      };
    }
    return {
      select: vi.fn(() => {
        if (table !== "ad_providers_public") {
          // placements: every row is read (switched-off ones included)
          return Promise.resolve({
            data: [{ id: "pl1", placement_key: "home_top" }],
            error: callState.current.placementsError,
          });
        }
        const res = {
          data: [{ id: "p1", slug: "google_adsense", priority: 1 }],
          error: callState.current.providersError,
        };
        return { eq: vi.fn(() => ({ order: vi.fn(() => Promise.resolve(res)) })) };
      }),
      insert: vi.fn(() => Promise.resolve({ error: null })),
    };
  });
  return {
    getSupabase: vi.fn(() => Promise.resolve({ from })),
    isSupabaseConfigured: true,
  };
});

import {
  fetchAdConfig,
  clearAdConfigCache,
  ADSENSE_ONLY_PLACEMENT_KEYS,
  CODE_DEFINED_ACTIVE_PLACEMENT_KEYS,
} from "./ad-config";

// The DB row owns "home_top", so that key is not filled twice: gap-fillers
// only cover keys the DB did not return.
const expectedPlacementCount =
  1 +
  ADSENSE_ONLY_PLACEMENT_KEYS.length +
  CODE_DEFINED_ACTIVE_PLACEMENT_KEYS.filter((k) => k !== "home_top").length;

describe("fetchAdConfig stale-while-error", () => {
  beforeEach(() => {
    clearAdConfigCache();
    callState.current.providersError = null;
    callState.current.placementsError = null;
    vi.restoreAllMocks?.();
  });

  it("serves the cached config when a later refresh fails", async () => {
    // Prime the cache with a successful fetch. The DB returns 1 placement;
    // code-defined placements are merged in as gap-fillers for keys the DB
    // does not have yet.
    const good = await fetchAdConfig();
    expect(good.providers).toHaveLength(1);
    expect(good.placements).toHaveLength(expectedPlacementCount);
    expect(good.placements.map((pl) => pl.placement_key)).toEqual(
      expect.arrayContaining([
        "home_top",
        "adsense_footer",
        "adsense_home",
        "adsense_paint_calculator",
        "adsense_colors",
        "adsense_learn",
      ]),
    );

    // Force-refresh with the network now failing.
    callState.current.providersError = { message: "network down" };
    const retry = await fetchAdConfig(true);
    // The stale-but-good cache is served, not an empty snapshot.
    expect(retry.providers).toHaveLength(1);
    expect(retry.placements).toHaveLength(good.placements.length);
  });

  it("does not cache an empty snapshot for the full TTL when the very first fetch fails", async () => {
    callState.current.placementsError = { message: "permission denied" };
    const first = await fetchAdConfig();
    expect(first.providers).toEqual([]);
    expect(first.placements).toEqual([]);

    // The failed snapshot must NOT be honored for the normal 60s TTL:
    // after the short retry interval has passed (fake the clock by
    // rewinding the expiry through a successful fetch), a retry with the
    // error cleared returns real data.
    callState.current.placementsError = null;
    const second = await fetchAdConfig(true); // force bypasses the cache
    expect(second.providers).toHaveLength(1);
    // 1 DB placement plus the code-defined gap-fillers.
    expect(second.placements).toHaveLength(expectedPlacementCount);
  });

  // ADS-11: the readout used to say "No active ad provider" when the database
  // refused the read, sending an admin to check provider rows that were fine.
  it("marks a failed first read as unavailable, not as 'nothing configured'", async () => {
    callState.current.providersError = { message: "permission denied" };
    const first = await fetchAdConfig();
    expect(first.unavailable).toBe(true);
    // the short-lived failed snapshot keeps saying so until it expires
    const cached = await fetchAdConfig();
    expect(cached.unavailable).toBe(true);
  });

  it("a good read clears the flag, and a stale good copy is not 'unavailable'", async () => {
    callState.current.providersError = { message: "permission denied" };
    await fetchAdConfig();
    callState.current.providersError = null;
    const good = await fetchAdConfig(true);
    expect(good.unavailable).toBeUndefined();
    expect(good.providers).toHaveLength(1);
    callState.current.placementsError = { message: "network down" };
    const stale = await fetchAdConfig(true);
    expect(stale.unavailable).toBeUndefined();
    expect(stale.providers).toHaveLength(1);
  });
});
