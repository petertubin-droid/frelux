/**
 * Behaviour: the AdSense publisher ID an admin saves reaches the ad code in
 * the one form Google accepts (`ca-pub-<digits>`), whatever form was pasted.
 *
 * Real fetchAdConfig and real AdSlot; only the database client is faked, with
 * a provider row as Admin -> Ads stores it.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, unknown[]>,
}));

vi.mock("@/lib/supabase-lazy", () => {
  function builder(table: string) {
    const result = () => ({ data: db.rows[table] ?? [], error: null });
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit", "neq", "gte", "lte", "is"]) {
      q[m] = () => q;
    }
    q.maybeSingle = async () => ({ data: (db.rows[table] ?? [])[0] ?? null, error: null });
    q.single = q.maybeSingle;
    q.insert = async () => ({ error: null });
    q.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve(result()).then(res, rej);
    return q;
  }
  const client = {
    from: (t: string) => builder(t),
    rpc: async () => ({ data: null, error: null }),
    auth: { getSession: async () => ({ data: { session: null } }) },
  };
  return { getSupabase: async () => client, isSupabaseConfigured: true };
});

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ isPaid: false, loading: false, user: null }),
}));
vi.mock("@/lib/network", async (orig) => ({
  ...(await orig<typeof import("@/lib/network")>()),
  shouldLoadAdSdks: () => true,
}));
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({ marketCode: "NG", availableMarkets: [] }),
}));

import AdSlot from "@/components/ui/AdSlot";
import { clearAdConfigCache, fetchAdConfig } from "@/lib/ad-config";

const CANONICAL = "ca-pub-4906239537212380";

function adsenseRow(publisher_id: unknown) {
  return {
    id: "prov-adsense",
    name: "Google AdSense",
    slug: "google_adsense",
    provider_type: "display",
    is_active: true,
    priority: 1,
    credentials: { publisher_id },
    settings: {},
    is_system: true,
    created_at: "",
    updated_at: "",
  };
}

function placement() {
  return {
    id: "pl-1",
    placement_key: "calculator_results",
    placement_name: "Calculator Results",
    placement_type: "banner",
    page_target: "calculator",
    provider_ids: ["prov-adsense"],
    ad_unit_ids: { "prov-adsense": "1234567890" },
    is_active: true,
    sort_order: 1,
    display_rules: { desktop: true, mobile: true, refresh_seconds: 0, min_height: 0 },
    created_at: "",
    updated_at: "",
  };
}

beforeEach(() => {
  clearAdConfigCache();
  localStorage.clear();
  document.head.querySelectorAll("script").forEach((s) => s.remove());
  delete (window as { adsbygoogle?: unknown }).adsbygoogle;
});

describe("AdSense publisher ID as saved by an admin", () => {
  it.each([
    ["the ca-pub form the label asks for", CANONICAL],
    ["the pub- form copied from ads.txt", "pub-4906239537212380"],
    ["with stray spaces and a newline", "  ca-pub-4906239537212380\n"],
    ["the bare account number", "4906239537212380"],
  ])("loads AdSense for %s", async (_label, saved) => {
    db.rows = { ad_providers_public: [adsenseRow(saved)], ad_placements: [placement()] };
    const { container } = render(<AdSlot slotKey="calculator_results" />);
    await waitFor(() =>
      expect(document.head.querySelector('script[src*="adsbygoogle.js"]')).not.toBeNull(),
    );
    const src = (document.head.querySelector('script[src*="adsbygoogle.js"]') as HTMLScriptElement).src;
    expect(new URL(src).searchParams.get("client")).toBe(CANONICAL);
    await waitFor(() =>
      expect(container.querySelector("ins.adsbygoogle")?.getAttribute("data-ad-client")).toBe(CANONICAL),
    );
  });

  it("treats a left-over placeholder as not configured instead of requesting ads for it", async () => {
    db.rows = {
      ad_providers_public: [adsenseRow("ca-pub-XXXXXXXXXXXXXXXX")],
      ad_placements: [placement()],
    };
    const { providers } = await fetchAdConfig(true);
    expect((providers[0].credentials as Record<string, unknown>).publisher_id).toBe("");
    const { container } = render(<AdSlot slotKey="calculator_results" />);
    await new Promise((r) => setTimeout(r, 50));
    expect(document.head.querySelector('script[src*="adsbygoogle.js"]')).toBeNull();
    expect(container.querySelector("ins.adsbygoogle")).toBeNull();
  });

  it("leaves other networks' publisher IDs exactly as saved", async () => {
    db.rows = {
      ad_providers_public: [
        { ...adsenseRow(CANONICAL), id: "a" },
        { ...adsenseRow("frelux-network"), id: "t", slug: "taboola" },
      ],
      ad_placements: [],
    };
    const { providers } = await fetchAdConfig(true);
    const taboola = providers.find((p) => p.slug === "taboola")!;
    expect((taboola.credentials as Record<string, unknown>).publisher_id).toBe("frelux-network");
  });
});
