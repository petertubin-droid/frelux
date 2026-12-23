import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { DbAdPlacement, DbAdProvider } from "@/types/database";
import type { Campaign } from "@/lib/ads/campaigns";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(() => ({ isPaid: false, loading: false })),
  fetchAdConfig: vi.fn(),
  shouldLoadAdSdks: vi.fn(() => true),
  syncAdPushWorker: vi.fn<(args: { adsAllowed: boolean }) => Promise<void>>(async () => undefined),
  loadCampaigns: vi.fn(),
  recordCampaignEvent: vi.fn(async () => true),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock("@/lib/ad-config", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ad-config")>("@/lib/ad-config");
  return {
    ...actual,
    fetchAdConfig: () => mocks.fetchAdConfig(),
    logAdEvent: vi.fn(async () => undefined),
  };
});

vi.mock("@/lib/network", () => ({
  shouldLoadAdSdks: () => mocks.shouldLoadAdSdks(),
}));

vi.mock("@/lib/ad-worker", () => ({
  syncAdPushWorker: (args: { adsAllowed: boolean }) =>
    mocks.syncAdPushWorker(args),
}));

vi.mock("@/lib/ads/campaigns", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ads/campaigns")>(
    "@/lib/ads/campaigns",
  );
  return {
    ...actual,
    loadCampaigns: () => mocks.loadCampaigns(),
    recordCampaignEvent: mocks.recordCampaignEvent,
  };
});

vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({ marketCode: "NG", availableMarkets: [] }),
}));

import AdsterraDirectLink from "@/components/ui/AdsterraDirectLink";
import { MonetagInPagePush } from "@/components/ads/MonetagInPagePush";
import { AdPushWorkerGate } from "@/components/ads/AdPushWorkerGate";
import { CampaignSlot } from "@/components/ads/CampaignSlot";
import AdSlot from "@/components/ui/AdSlot";
import {
  canServeProviderAds,
  setThirdPartyNetworksForTests,
} from "@/lib/ad-consent";
import { firstBlockingGate } from "@/lib/ad-gate";
import {
  MONETAG_TAG_DOMAIN,
  MONETAG_TAG_URL,
  MONETAG_VIGNETTE_URL,
  extractAdsterraScriptSrc,
  getAdsterraSiteWideScripts,
  getMonetagAutoZoneScripts,
  getMonetagFormatScriptUrl,
  resolveAdsterraScriptUrl,
} from "@/lib/ad-network-formats";

function setConsent(advertising: boolean | null) {
  if (advertising === null) {
    localStorage.removeItem("frelux_cookie_consent");
  } else {
    localStorage.setItem(
      "frelux_cookie_consent",
      JSON.stringify({
        version: 2,
        timestamp: Date.now(),
        categories: { necessary: true, analytics: false, advertising },
      }),
    );
  }
  window.dispatchEvent(new Event("frelux:cookie-consent"));
}

function makeProvider(overrides: Partial<DbAdProvider>): DbAdProvider {
  return {
    id: overrides.id ?? "prov-1",
    name: overrides.name ?? "Provider",
    slug: overrides.slug ?? "google_adsense",
    provider_type: overrides.provider_type ?? "display",
    is_active: overrides.is_active ?? true,
    priority: overrides.priority ?? 1,
    credentials: overrides.credentials ?? {},
    settings: overrides.settings ?? {},
    is_system: overrides.is_system ?? true,
    created_at: "",
    updated_at: "",
  };
}

function makePlacement(overrides: Partial<DbAdPlacement>): DbAdPlacement {
  return {
    id: overrides.id ?? "pl-1",
    placement_key: overrides.placement_key ?? "calculator_results",
    placement_name: overrides.placement_name ?? "Calculator Results",
    placement_type: overrides.placement_type ?? "banner",
    page_target: overrides.page_target ?? "calculator",
    provider_ids: overrides.provider_ids ?? [],
    ad_unit_ids: overrides.ad_unit_ids ?? {},
    is_active: overrides.is_active ?? true,
    sort_order: overrides.sort_order ?? 1,
    display_rules: overrides.display_rules ?? {
      desktop: true,
      mobile: true,
      refresh_seconds: 0,
      min_height: 0,
    },
    created_at: "",
    updated_at: "",
  };
}

function makeCampaign(overrides: Partial<Campaign> = {}): Campaign {
  return {
    id: "camp-1",
    name: "Partner Cement Deal",
    slug: "partner-cement-deal",
    campaign_type: "sponsored",
    status: "active",
    format: "native",
    headline: "Save on bulk cement delivery",
    description: "Verified distributors near your site.",
    cta_label: "View offer",
    destination_url: "https://partner.example.com/cement",
    is_external: true,
    image_url: null,
    image_alt: null,
    advertiser_name: "Partner Cement",
    advertiser_logo_url: null,
    is_sponsored: true,
    priority: 10,
    weight: 1,
    placements: ["calculator_results"],
    target_markets: ["NG"],
    target_tools: [],
    target_categories: [],
    target_devices: ["desktop", "tablet", "mobile"],
    starts_at: null,
    ends_at: null,
    max_impressions: null,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  delete (window as { adsbygoogle?: unknown }).adsbygoogle;
  setThirdPartyNetworksForTests(true);
  mocks.useAuth.mockReturnValue({ isPaid: false, loading: false });
  mocks.shouldLoadAdSdks.mockReturnValue(true);
  setConsent(true);
});

afterEach(() => {
  setThirdPartyNetworksForTests(null);
  vi.restoreAllMocks();
});

describe("Ads tags & delivery behavior", () => {
  describe("AdsterraDirectLink", () => {
    const adsterraProvider = (
      creds: Record<string, unknown> = {},
      settings: Record<string, unknown> = {},
    ) =>
      makeProvider({
        id: "prov-adsterra",
        name: "Adsterra",
        slug: "adsterra",
        credentials: {
          direct_link_url: "https://www.highperformanceformat.com/smartlink/abc",
          direct_link_label: "Sponsored partner deal",
          ...creds,
        },
        settings,
      });

    it("renders a sponsored rel-hardened link when free visitor grants consent and third-party switch is on", async () => {
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [adsterraProvider()],
        placements: [],
      });

      render(<AdsterraDirectLink />);

      const link = await screen.findByRole("link", {
        name: "Sponsored partner deal",
      });
      expect(link).toHaveAttribute(
        "href",
        "https://www.highperformanceformat.com/smartlink/abc",
      );
      expect(link).toHaveAttribute("rel", "sponsored noopener noreferrer");
      expect(link).toHaveAttribute("target", "_blank");
    });

    it("suppresses the link when thirdPartyNetworksEnabled is false (AdSense review mode)", async () => {
      setThirdPartyNetworksForTests(false);
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [adsterraProvider()],
        placements: [],
      });

      const { container } = render(<AdsterraDirectLink />);
      await waitFor(() => {
        expect(mocks.fetchAdConfig).toHaveBeenCalled();
      });
      expect(container).toBeEmptyDOMElement();
    });

    it("suppresses the link for paid subscribers and while auth is loading", async () => {
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [adsterraProvider()],
        placements: [],
      });

      mocks.useAuth.mockReturnValue({ isPaid: true, loading: false });
      const { container, rerender } = render(<AdsterraDirectLink />);
      await waitFor(() => {
        expect(mocks.fetchAdConfig).toHaveBeenCalled();
      });
      expect(container).toBeEmptyDOMElement();

      mocks.useAuth.mockReturnValue({ isPaid: false, loading: true });
      rerender(<AdsterraDirectLink />);
      expect(container).toBeEmptyDOMElement();
    });

    it("hides the link without advertising consent and reveals it when consent is granted", async () => {
      setConsent(false);
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [adsterraProvider()],
        placements: [],
      });

      render(<AdsterraDirectLink />);
      await waitFor(() => {
        expect(mocks.fetchAdConfig).toHaveBeenCalled();
      });
      expect(screen.queryByRole("link")).not.toBeInTheDocument();

      act(() => {
        setConsent(true);
      });
      expect(
        await screen.findByRole("link", { name: "Sponsored partner deal" }),
      ).toBeInTheDocument();
    });

    it("rejects non-HTTPS direct link URLs and honors display_ads_enabled=false", async () => {
      mocks.fetchAdConfig.mockResolvedValueOnce({
        providers: [
          adsterraProvider({
            direct_link_url: "http://insecure.example.com/offer",
          }),
        ],
        placements: [],
      });
      const first = render(<AdsterraDirectLink />);
      await waitFor(() => expect(mocks.fetchAdConfig).toHaveBeenCalledTimes(1));
      expect(first.container).toBeEmptyDOMElement();
      first.unmount();

      mocks.fetchAdConfig.mockResolvedValueOnce({
        providers: [adsterraProvider({}, { display_ads_enabled: false })],
        placements: [],
      });
      const second = render(<AdsterraDirectLink />);
      await waitFor(() => expect(mocks.fetchAdConfig).toHaveBeenCalledTimes(2));
      expect(second.container).toBeEmptyDOMElement();
    });
  });

  describe("MonetagInPagePush", () => {
    const monetagSetup = () => ({
      providers: [
        makeProvider({
          id: "prov-monetag",
          name: "Monetag",
          slug: "monetag",
          credentials: { zone_id: "778899" },
        }),
      ],
      placements: [
        makePlacement({
          id: "pl-push",
          placement_key: "calculator_push",
          placement_name: "Calculator Push",
          provider_ids: ["prov-monetag"],
          ad_unit_ids: { "prov-monetag": "991122" },
        }),
      ],
    });

    it("injects Monetag in-page push tag with pinned domain and zone once per session", async () => {
      mocks.fetchAdConfig.mockResolvedValue(monetagSetup());

      const { unmount } = render(<MonetagInPagePush />);
      await waitFor(() => {
        const script = document.head.querySelector(
          'script[data-frelux-monetag-push]',
        );
        expect(script).not.toBeNull();
        expect(script?.getAttribute("src")).toBe(MONETAG_TAG_URL);
        expect(script?.getAttribute("data-zone")).toBe("778899");
        expect(script?.getAttribute("data-domain")).toBe(MONETAG_TAG_DOMAIN);
        expect(script?.getAttribute("data-cfasync")).toBe("false");
      });

      unmount();
      // Remounting in the same session must not inject a second push tag.
      render(<MonetagInPagePush />);
      await waitFor(() => {
        expect(
          document.head.querySelectorAll(
            'script[data-frelux-monetag-push]',
          ),
        ).toHaveLength(1);
      });
    });

    it("suppresses injection for paid users, Save-Data mode, and disabled third-party switch", async () => {
      mocks.fetchAdConfig.mockResolvedValue(monetagSetup());

      mocks.useAuth.mockReturnValue({ isPaid: true, loading: false });
      const paid = render(<MonetagInPagePush />);
      await new Promise((r) => setTimeout(r, 10));
      expect(
        document.head.querySelector('script[data-frelux-monetag-push]'),
      ).toBeNull();
      paid.unmount();

      mocks.useAuth.mockReturnValue({ isPaid: false, loading: false });
      mocks.shouldLoadAdSdks.mockReturnValue(false);
      const slow = render(<MonetagInPagePush />);
      await new Promise((r) => setTimeout(r, 10));
      expect(
        document.head.querySelector('script[data-frelux-monetag-push]'),
      ).toBeNull();
      slow.unmount();

      mocks.shouldLoadAdSdks.mockReturnValue(true);
      setThirdPartyNetworksForTests(false);
      render(<MonetagInPagePush />);
      await new Promise((r) => setTimeout(r, 10));
      expect(
        document.head.querySelector('script[data-frelux-monetag-push]'),
      ).toBeNull();
    });
  });

  describe("AdSlot tag injection & safety", () => {
    it("injects one AdSense script and pushes NPA flag when advertising consent is absent", async () => {
      setConsent(null);
      const adsense = makeProvider({
        id: "prov-adsense",
        name: "Google AdSense",
        slug: "google_adsense",
        credentials: { publisher_id: "ca-pub-4906239537212380" },
      });
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [adsense],
        placements: [
          makePlacement({
            placement_key: "calculator_results",
            provider_ids: ["prov-adsense"],
            ad_unit_ids: { "prov-adsense": "1234567890" },
          }),
        ],
      });

      render(<AdSlot slotKey="calculator_results" />);

      await waitFor(() => {
        expect(document.head.querySelectorAll('script[src*="adsbygoogle.js"]')).toHaveLength(1);
        const queue = (window as { adsbygoogle?: unknown[] }).adsbygoogle;
        expect(queue).toBeDefined();
        expect(queue?.[0]).toEqual({
          google_ad_client: "ca-pub-4906239537212380",
          requestNonPersonalizedAds: 1,
        });
      });
    });

    it("handles quote characters in PropellerAds and Monetag zone IDs without throwing selector SyntaxError", async () => {
      const weirdPropellerZone = '99"bad]zone';
      const weirdMonetagZone = '77"bad]zone';
      const propeller = makeProvider({
        id: "prov-prop",
        name: "PropellerAds",
        slug: "propellerads",
        credentials: { zone_id: weirdPropellerZone },
      });
      const monetag = makeProvider({
        id: "prov-monetag",
        name: "Monetag",
        slug: "monetag",
        credentials: { zone_id: weirdMonetagZone },
      });
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [propeller, monetag],
        placements: [
          makePlacement({
            placement_key: "slot_prop",
            provider_ids: ["prov-prop"],
            ad_unit_ids: { "prov-prop": weirdPropellerZone },
          }),
          makePlacement({
            placement_key: "slot_monetag",
            provider_ids: ["prov-monetag"],
            ad_unit_ids: { "prov-monetag": weirdMonetagZone },
          }),
        ],
      });

      const r1 = render(
        <AdSlot slotKey="slot_prop" providerSlug="propellerads" />,
      );
      await waitFor(() => {
        const script = Array.from(
          document.head.querySelectorAll("script[data-propeller-zone]"),
        ).find(
          (el) => el.getAttribute("data-propeller-zone") === weirdPropellerZone,
        );
        expect(script).toBeDefined();
      });
      r1.unmount();

      render(<AdSlot slotKey="slot_monetag" providerSlug="monetag" />);
      await waitFor(() => {
        const script = Array.from(
          document.head.querySelectorAll("script[data-zone]"),
        ).find((el) => el.getAttribute("data-zone") === weirdMonetagZone);
        expect(script).toBeDefined();
        expect(script?.getAttribute("data-domain")).toBe(MONETAG_TAG_DOMAIN);
      });
    });

    it("suppresses AdSlot tag injection for paid subscribers", async () => {
      mocks.useAuth.mockReturnValue({ isPaid: true, loading: false });
      mocks.fetchAdConfig.mockResolvedValue({
        providers: [
          makeProvider({
            id: "prov-adsense",
            slug: "google_adsense",
            credentials: { publisher_id: "ca-pub-4906239537212380" },
          }),
        ],
        placements: [
          makePlacement({
            placement_key: "calculator_results",
            provider_ids: ["prov-adsense"],
          }),
        ],
      });

      const { container } = render(<AdSlot slotKey="calculator_results" />);
      await new Promise((r) => setTimeout(r, 10));
      expect(container).toBeEmptyDOMElement();
      expect(
        document.head.querySelector('script[src*="adsbygoogle.js"]'),
      ).toBeNull();
    });
  });

  describe("CampaignSlot resilience & tracking", () => {
    it("falls back safely when sessionStorage.getItem throws SecurityError and records click events", async () => {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new DOMException("Storage blocked", "SecurityError");
      });
      let ioCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;
      const origIO = globalThis.IntersectionObserver;
      class MockIO {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          ioCallback = cb;
        }
        observe() {
          // trigger visibility on next microtask
          queueMicrotask(() => ioCallback?.([{ isIntersecting: true }]));
        }
        disconnect() {}
      }
      globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver;

      mocks.loadCampaigns.mockResolvedValue([makeCampaign()]);

      try {
        render(
          <MemoryRouter>
            <CampaignSlot placement="calculator_results" />
          </MemoryRouter>,
        );

        const link = await screen.findByRole("link", { name: /View offer/i });
        expect(link).toHaveAttribute("rel", "sponsored noopener noreferrer");
        await waitFor(() => {
          expect(mocks.recordCampaignEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: "impression" }),
          );
        });

      fireEvent.click(link);
      expect(mocks.recordCampaignEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "click" }),
      );
      } finally {
        globalThis.IntersectionObserver = origIO;
      }
    });

    it("renders nothing without unhandled rejection when loadCampaigns rejects", async () => {
      mocks.loadCampaigns.mockRejectedValue(new Error("Network down"));

      const { container } = render(
        <MemoryRouter>
          <CampaignSlot placement="calculator_results" />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(mocks.loadCampaigns).toHaveBeenCalled();
      });
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe("AdPushWorkerGate", () => {
    it("waits during auth loading, enables for consented free viewers, and disables for paid or declined viewers", async () => {
      mocks.useAuth.mockReturnValue({ isPaid: false, loading: true });
      const { rerender } = render(<AdPushWorkerGate />);
      expect(mocks.syncAdPushWorker).not.toHaveBeenCalled();

      mocks.useAuth.mockReturnValue({ isPaid: false, loading: false });
      rerender(<AdPushWorkerGate />);
      await waitFor(() => {
        expect(mocks.syncAdPushWorker).toHaveBeenLastCalledWith({
          adsAllowed: true,
        });
      });

      act(() => {
        setConsent(false);
      });
      await waitFor(() => {
        expect(mocks.syncAdPushWorker).toHaveBeenLastCalledWith({
          adsAllowed: false,
        });
      });

      act(() => {
        setConsent(true);
      });
      mocks.useAuth.mockReturnValue({ isPaid: true, loading: false });
      rerender(<AdPushWorkerGate />);
      await waitFor(() => {
        expect(mocks.syncAdPushWorker).toHaveBeenLastCalledWith({
          adsAllowed: false,
        });
      });
    });
  });

  describe("Consent, gate priority & tag parsers", () => {
    it("orders blocking gates correctly and respects the third-party review switch", () => {
      expect(
        firstBlockingGate({
          pathname: "/admin/ads",
          isPaid: true,
          authLoading: true,
          hasConsentChoice: false,
          slowNetwork: true,
        }),
      ).toBe("admin-route");

      expect(
        firstBlockingGate({
          pathname: "/",
          isPaid: true,
          authLoading: true,
          hasConsentChoice: false,
          slowNetwork: true,
        }),
      ).toBe("entitlement-loading");

      expect(
        firstBlockingGate({
          pathname: "/",
          isPaid: true,
          authLoading: false,
          hasConsentChoice: true,
          slowNetwork: true,
        }),
      ).toBe("paid");

      expect(
        firstBlockingGate({
          pathname: "/",
          isPaid: false,
          authLoading: false,
          hasConsentChoice: false,
          slowNetwork: true,
        }),
      ).toBe("slow-network");

      expect(
        firstBlockingGate({
          pathname: "/",
          isPaid: false,
          authLoading: false,
          hasConsentChoice: false,
          slowNetwork: false,
        }),
      ).toBeNull();

      setConsent(true);
      setThirdPartyNetworksForTests(false);
      expect(canServeProviderAds("google_adsense")).toBe(true);
      expect(canServeProviderAds("monetag")).toBe(false);
      expect(canServeProviderAds("adsterra")).toBe(false);
    });

    it("parses allowlisted Adsterra script tags and picks Monetag vignette vs multi-tag loaders", () => {
      const snippet =
        '<script type="text/javascript" src="//www.highperformanceformat.com/abc123def456/invoke.js"></script>';
      expect(extractAdsterraScriptSrc(snippet)).toBe(
        "//www.highperformanceformat.com/abc123def456/invoke.js",
      );
      expect(
        resolveAdsterraScriptUrl(
          '<script src="https://evil.example.com/steal.js"></script>',
          {
            serveDomain: "www.highperformanceformat.com",
            defaultScript: "invoke.js",
          },
        ),
      ).toBeNull();

      const adsterra = makeProvider({
        slug: "adsterra",
        credentials: {
          popunder_key: snippet,
          social_bar_key: "deadbeef01234567deadbeef01234567",
        },
      });
      expect(
        getAdsterraSiteWideScripts(adsterra, "www.highperformanceformat.com"),
      ).toEqual([
        {
          format: "popunder",
          src: "https://www.highperformanceformat.com/abc123def456/invoke.js",
        },
        {
          format: "social_bar",
          src: "https://www.highperformanceformat.com/deadbeef01234567deadbeef01234567/invoke.js",
        },
      ]);

      const monetag = makeProvider({
        slug: "monetag",
        credentials: {
          vignette_zone_id: "112233",
          popunder_zone_id: "445566",
        },
      });
      expect(getMonetagFormatScriptUrl(monetag, "vignette")).toBe(
        MONETAG_VIGNETTE_URL,
      );
      expect(getMonetagFormatScriptUrl(monetag, "popunder")).toBe(
        MONETAG_TAG_URL,
      );
      expect(getMonetagAutoZoneScripts(monetag)).toEqual([
        { format: "popunder", zone: "445566", src: MONETAG_TAG_URL },
        { format: "vignette", zone: "112233", src: MONETAG_VIGNETTE_URL },
      ]);
    });
  });
});
