import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

type Row = Record<string, unknown>;
type QueryResult = { data: unknown; error: { message: string } | null };

const db = vi.hoisted(() => ({
  providers: [] as Row[],
  placements: [] as Row[],
  analytics: [] as Row[],
  campaigns: [] as Row[],
  campaignEvents: [] as Row[],
  profileRole: "admin",
  user: { id: "admin-1", email: "admin@frelux.app" } as {
    id: string;
    email: string;
  } | null,
  fromHandlers: new Map<string, (action: string, payload?: unknown) => Promise<QueryResult>>(),
  mutations: [] as Array<{
    table: string;
    action: string;
    payload: unknown;
    eq?: Record<string, unknown>;
  }>,
  clearAdConfigCache: vi.fn(),
  invalidateCampaignCache: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: db.user, loading: false })),
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

vi.mock("@/lib/ad-config", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ad-config")>("@/lib/ad-config");
  return {
    ...actual,
    clearAdConfigCache: () => db.clearAdConfigCache(),
  };
});

vi.mock("@/lib/ads/campaigns", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ads/campaigns")>(
    "@/lib/ads/campaigns",
  );
  return {
    ...actual,
    invalidateCampaignCache: () => db.invalidateCampaignCache(),
  };
});

function defaultRows(table: string): Row[] {
  if (table === "ad_providers") return db.providers;
  if (table === "ad_placements") return db.placements;
  if (table === "ad_analytics_events") return db.analytics;
  if (table === "ad_campaigns") return db.campaigns;
  if (table === "ad_campaign_events") return db.campaignEvents;
  if (table === "profiles") return [{ id: "admin-1", role: db.profileRole }];
  return [];
}

function makeChain(table: string, action: string, payload?: unknown) {
  const eqs: Record<string, unknown> = {};
  const run = async (): Promise<QueryResult> => {
    if (action !== "select") {
      db.mutations.push({ table, action, payload, eq: { ...eqs } });
    }
    const handler = db.fromHandlers.get(table);
    if (handler) {
      return handler(action, payload);
    }
    if (action === "select") {
      return { data: defaultRows(table), error: null };
    }
    // Writes hand the changed rows back, as PostgREST does after .select().
    if (action === "upsert" || action === "update") {
      return {
        data: Array.isArray(payload) ? payload : [payload],
        error: null,
      };
    }
    return { data: null, error: null };
  };

  const chain: Record<string, unknown> = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    gte: () => chain,
    in: () => chain,
    neq: () => chain,
    not: () => chain,
    eq: (col: string, val: unknown) => {
      eqs[col] = val;
      return chain;
    },
    maybeSingle: async () => {
      const res = await run();
      const first = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
      return { data: first, error: res.error };
    },
    then: (
      onFulfilled?: (v: QueryResult) => unknown,
      onRejected?: (e: unknown) => unknown,
    ) => run().then(onFulfilled, onRejected),
  };
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: db.user }, error: null })),
    },
    from: (table: string) => ({
      select: () => makeChain(table, "select"),
      insert: (payload: unknown) => makeChain(table, "insert", payload),
      update: (payload: unknown) => makeChain(table, "update", payload),
      upsert: (payload: unknown) => makeChain(table, "upsert", payload),
      delete: () => makeChain(table, "delete"),
    }),
  },
}));

import AdminAds from "@/pages/admin/AdminAds";
import NetworkHub from "@/pages/admin/NetworkHub";
import AdManager from "@/pages/admin/AdManager";

function resetFixtures() {
  db.user = { id: "admin-1", email: "admin@frelux.app" };
  db.profileRole = "admin";
  db.fromHandlers.clear();
  db.mutations.length = 0;
  db.clearAdConfigCache.mockClear();
  db.invalidateCampaignCache.mockClear();

  db.providers = [
    {
      id: "prov-adsense",
      name: "Google AdSense",
      slug: "google_adsense",
      provider_type: "display",
      is_active: true,
      priority: 1,
      credentials: { publisher_id: "ca-pub-4906239537212380" },
      settings: { auto_ads: true, display_ads_enabled: true },
      is_system: true,
      created_at: "",
      updated_at: "",
    },
    {
      id: "prov-monetag",
      name: "Monetag",
      slug: "monetag",
      provider_type: "mixed",
      is_active: true,
      priority: 2,
      credentials: { zone_id: "1234567" },
      settings: { display_ads_enabled: true },
      is_system: true,
      created_at: "",
      updated_at: "",
    },
    {
      id: "prov-custom",
      name: "Custom Partner",
      slug: "custom_partner",
      provider_type: "display",
      is_active: true,
      priority: 3,
      credentials: {},
      settings: {},
      is_system: false,
      created_at: "",
      updated_at: "",
    },
  ];

  db.placements = [
    {
      id: "pl-1",
      placement_key: "calculator_top",
      placement_name: "Calculator Top",
      placement_type: "banner",
      provider_ids: ["prov-adsense"],
      ad_unit_ids: { "prov-adsense": "1111111111" },
      is_active: true,
      sort_order: 10,
      fallback_enabled: true,
      min_interval_seconds: 0,
      max_per_session: 0,
      target_pages: [],
      exclude_pages: [],
      responsive: true,
      dimensions: {},
      created_at: "",
      updated_at: "",
    },
    {
      id: "pl-2",
      placement_key: "calculator_results",
      placement_name: "Calculator Results",
      placement_type: "banner",
      provider_ids: ["prov-monetag"],
      ad_unit_ids: { "prov-monetag": "222222" },
      is_active: true,
      sort_order: 20,
      fallback_enabled: true,
      min_interval_seconds: 0,
      max_per_session: 0,
      target_pages: [],
      exclude_pages: [],
      responsive: true,
      dimensions: {},
      created_at: "",
      updated_at: "",
    },
  ];

  db.analytics = [
    {
      event_type: "impression",
      provider_id: "prov-adsense",
      revenue_estimated: 1.5,
      created_at: new Date().toISOString(),
      ad_providers: { name: "Google AdSense" },
    },
    {
      event_type: "click",
      provider_id: "prov-adsense",
      revenue_estimated: 0.75,
      created_at: new Date().toISOString(),
      ad_providers: { name: "Google AdSense" },
    },
  ];

  db.campaigns = [
    {
      id: "camp-1",
      name: "Lafarge Promo Q4",
      slug: "lafarge-promo-q4",
      campaign_type: "sponsored",
      status: "active",
      format: "native",
      headline: "High Quality Portland Cement",
      description: "Order directly from verified distributors",
      cta_label: "View Prices",
      destination_url: "https://example.com/lafarge",
      is_external: true,
      image_url: null,
      image_alt: null,
      advertiser_name: "Lafarge Nigeria",
      advertiser_logo_url: null,
      is_sponsored: true,
      priority: 100,
      weight: 1,
      target_markets: ["NG"],
      placements: ["calculator_results"],
      target_tools: [],
      target_categories: [],
      target_devices: ["desktop", "mobile"],
      starts_at: null,
      ends_at: null,
      created_at: "2026-11-01T00:00:00Z",
    },
  ];

  db.campaignEvents = [
    {
      id: "ev-1",
      campaign_id: "camp-1",
      event_type: "impression",
      placement: "calculator_results",
      tool_key: "cement-calculator",
      market_code: "NG",
      device: "desktop",
      value: 1,
      created_at: "2026-11-05T00:00:00Z",
    },
  ];
}

function renderAdmin(node: React.ReactElement) {
  return render(
    <MemoryRouter>
      <ToastProvider>{node}</ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  resetFixtures();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Admin Ads system behavior", () => {
  describe("AdminAds", () => {
    it("surfaces a rejected provider load instead of hanging on loading", async () => {
      db.fromHandlers.set("ad_providers", async () => {
        throw new Error("Connection dropped");
      });

      renderAdmin(<AdminAds />);

      expect((await screen.findAllByText(/Connection dropped/)).length).toBeGreaterThan(0);
      expect(screen.queryByText(/Fetching ad providers/i)).not.toBeInTheDocument();
    });

    it("uses real accessible toggle labels and swaps placement sort_order accurately across consecutive moves", async () => {
      const user = userEvent.setup();
      renderAdmin(<AdminAds />);

      await screen.findByText("Google AdSense");
      // Verified fix: srLabel renders the real provider name, not literal template text.
      expect(screen.getByRole("switch", { name: "Active: Google AdSense" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Placements" }));
      await screen.findByText("Calculator Top");
      expect(screen.getByRole("switch", { name: "Active: Calculator Top" })).toBeInTheDocument();

      // Move Calculator Top down, then move it right back up.
      const moveDownButtons = screen.getAllByRole("button", {
        name: /^Move down/,
      });
      await user.click(moveDownButtons[0]);

      await waitFor(() => {
        const updates = db.mutations.filter(
          (m) => m.table === "ad_placements" && m.action === "update",
        );
        expect(updates).toHaveLength(2);
        expect(updates).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              eq: { id: "pl-1" },
              payload: { sort_order: 20 },
            }),
            expect.objectContaining({
              eq: { id: "pl-2" },
              payload: { sort_order: 10 },
            }),
          ]),
        );
      });

      db.mutations.length = 0;
      const moveUpButtons = screen.getAllByRole("button", { name: /^Move up/ });
      await user.click(moveUpButtons[1]);

      await waitFor(() => {
        const updates = db.mutations.filter(
          (m) => m.table === "ad_placements" && m.action === "update",
        );
        // Verified fix: local sort_order swapped too, so moving back up writes 10 & 20 (not stale values).
        expect(updates).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              eq: { id: "pl-1" },
              payload: { sort_order: 10 },
            }),
            expect.objectContaining({
              eq: { id: "pl-2" },
              payload: { sort_order: 20 },
            }),
          ]),
        );
      });
    });

    it("surfaces ad_providers errors on the Placements tab instead of hiding them", async () => {
      const user = userEvent.setup();
      renderAdmin(<AdminAds />);
      await screen.findByText("Google AdSense");

      db.fromHandlers.set("ad_providers", async () => ({
        data: null,
        error: { message: "Providers fetch forbidden" },
      }));

      await user.click(screen.getByRole("button", { name: "Placements" }));
      expect(
        await screen.findByText(/Providers fetch forbidden/),
      ).toBeInTheDocument();
    });

    it("ignores stale Analytics responses when switching date range quickly", async () => {
      const user = userEvent.setup();
      renderAdmin(<AdminAds />);
      await screen.findByText("Google AdSense");

      let resolveSlow!: (v: QueryResult) => void;
      let callCount = 0;
      db.fromHandlers.set("ad_analytics_events", () => {
        callCount += 1;
        if (callCount === 1) {
          return Promise.resolve({
            data: [
              {
                event_type: "impression",
                provider_id: "prov-adsense",
                revenue_estimated: 5.0,
                created_at: new Date().toISOString(),
                ad_providers: { name: "Google AdSense" },
              },
            ],
            error: null,
          });
        }
        if (callCount === 2) {
          return new Promise<QueryResult>((resolve) => {
            resolveSlow = resolve;
          });
        }
        return Promise.resolve({
          data: [
            {
              event_type: "impression",
              provider_id: "prov-adsense",
              revenue_estimated: 99.0,
              created_at: new Date().toISOString(),
              ad_providers: { name: "Google AdSense" },
            },
          ],
          error: null,
        });
      });

      await user.click(screen.getByRole("button", { name: "Analytics" }));
      await screen.findAllByText("$5.00");
      await user.click(screen.getByRole("button", { name: "7 days" }));
      await user.click(screen.getByRole("button", { name: "90 days" }));

      expect((await screen.findAllByText("$99.00")).length).toBeGreaterThan(0);

      // Now resolve the older 7-day request with stale data.
      resolveSlow({
        data: [
          {
            event_type: "impression",
            provider_id: "prov-adsense",
            revenue_estimated: 1.0,
            created_at: new Date().toISOString(),
            ad_providers: { name: "Google AdSense" },
          },
        ],
        error: null,
      });

      await new Promise((r) => setTimeout(r, 20));
      expect(screen.getAllByText("$99.00").length).toBeGreaterThan(0);
      expect(screen.queryByText("$1.00")).not.toBeInTheDocument();
    });
  });

  describe("NetworkHub", () => {
    it("surfaces a rejected load error and stops loading instead of hanging forever", async () => {
      db.fromHandlers.set("ad_providers", async () => {
        throw new Error("Supabase unreachable");
      });

      renderAdmin(<NetworkHub />);

      expect(
        await screen.findByText(/Supabase unreachable/),
      ).toBeInTheDocument();
    });

    it("edits provider credentials, saves master sync, and clears the ad config cache", async () => {
      const user = userEvent.setup();
      renderAdmin(<NetworkHub />);

      const pubInput = await screen.findByDisplayValue("ca-pub-4906239537212380");
      await user.clear(pubInput);
      await user.type(pubInput, "ca-pub-9999999999999999");

      const saveBtn = screen.getByRole("button", { name: /Save/i });
      await user.click(saveBtn);

      await waitFor(() => {
        const upsert = db.mutations.find(
          (m) => m.table === "ad_providers" && m.action === "upsert",
        );
        expect(upsert).toBeDefined();
        const rows = upsert?.payload as Array<{
          slug: string;
          credentials: Record<string, string>;
        }>;
        const adsenseRow = rows.find((r) => r.slug === "google_adsense");
        expect(adsenseRow?.credentials.publisher_id).toBe(
          "ca-pub-9999999999999999",
        );
        expect(db.clearAdConfigCache).toHaveBeenCalled();
      });

      expect(
        await screen.findByText(/Saved: all network settings synced/i),
      ).toBeInTheDocument();
    });
  });

  describe("AdManager", () => {
    it("blocks non-admin viewers cleanly", async () => {
      db.profileRole = "user";
      renderAdmin(<AdManager />);

      expect(
        await screen.findByText(/Admin access required|not an admin|restricted/i),
      ).toBeInTheDocument();
    });

    it("surfaces a rejected load error without hanging forever", async () => {
      db.fromHandlers.set("ad_campaigns", async () => {
        throw new Error("Campaign API offline");
      });

      renderAdmin(<AdManager />);

      expect(
        await screen.findByText("Campaign API offline"),
      ).toBeInTheDocument();
    });

    it("pauses a campaign, respects delete cancel/confirm, and recovers busy state when delete rejects", async () => {
      const user = userEvent.setup();
      renderAdmin(<AdManager />);

      await screen.findByText("Lafarge Promo Q4");

      await user.click(
        screen.getByRole("button", { name: "Pause campaign Lafarge Promo Q4" }),
      );
      await waitFor(() => {
        expect(db.mutations).toContainEqual(
          expect.objectContaining({
            table: "ad_campaigns",
            action: "update",
            payload: { status: "paused" },
            eq: { id: "camp-1" },
          }),
        );
        expect(db.invalidateCampaignCache).toHaveBeenCalled();
      });

      // Cancelling confirm must NOT delete the campaign.
      const confirmSpy = vi.fn(() => false);
      vi.stubGlobal("confirm", confirmSpy);
      db.mutations.length = 0;
      await user.click(
        screen.getByRole("button", { name: "Delete campaign Lafarge Promo Q4" }),
      );
      expect(confirmSpy).toHaveBeenCalled();
      expect(
        db.mutations.filter((m) => m.action === "delete"),
      ).toHaveLength(0);

      // Confirming a rejecting delete surfaces a notice and re-enables buttons.
      confirmSpy.mockReturnValue(true);
      db.fromHandlers.set("ad_campaigns", async (action) => {
        if (action === "delete") throw new Error("Delete RPC failed");
        return { data: db.campaigns, error: null };
      });
      await user.click(
        screen.getByRole("button", { name: "Delete campaign Lafarge Promo Q4" }),
      );

      expect(
        await screen.findByText("Not deleted: Delete RPC failed"),
      ).toBeInTheDocument();
      const delBtn = screen.getByRole("button", {
        name: "Delete campaign Lafarge Promo Q4",
      });
      expect(delBtn).not.toBeDisabled();
    });

    it("validates required campaign fields before attempting insert", async () => {
      const user = userEvent.setup();
      renderAdmin(<AdManager />);
      await screen.findByText("Lafarge Promo Q4");

      await user.click(screen.getByRole("button", { name: /New campaign/i }));
      const saveBtn = screen.getByRole("button", { name: /Create campaign/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(
          db.mutations.filter(
            (m) => m.table === "ad_campaigns" && m.action === "insert",
          ),
        ).toHaveLength(0);
      });
    });
  });
});
