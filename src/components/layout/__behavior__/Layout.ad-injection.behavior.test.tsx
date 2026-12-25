/**
 * Behaviour: site-wide ad tags injected by the Layout shell.
 *
 * Drives the real Layout effect end to end: entitlement, the cookie banner
 * answer (real lib/cookie-consent on localStorage), the third-party review
 * switch, the provider rows an admin saves, and the data-ad-gate readout.
 * Only the provider fetch, the network probe and the auth state are stubbed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { DbAdProvider } from "@/types/database";

const h = vi.hoisted(() => ({
  auth: { isPaid: false, loading: false } as { isPaid: boolean; loading: boolean },
  providers: [] as unknown[],
  configFails: false,
  configUnavailable: false,
  sdks: true,
}));

vi.mock("@/lib/auth", async (orig) => {
  const real = await orig<typeof import("@/lib/auth")>();
  const fake = () => ({
    user: null,
    session: null,
    isAdmin: false,
    isPaid: h.auth.isPaid,
    loading: h.auth.loading,
  });
  return {
    ...real,
    useAuth: fake,
    useAuthSafe: fake,
    useOptionalAuth: fake,
  };
});

vi.mock("@/lib/ad-config", async (orig) => {
  const real = await orig<typeof import("@/lib/ad-config")>();
  return {
    ...real,
    fetchAdConfig: vi.fn(async () => {
      if (h.configFails) throw new Error("ad_providers_public unavailable");
      if (h.configUnavailable)
        return { providers: [], placements: [], unavailable: true };
      return { providers: h.providers, placements: [] };
    }),
  };
});

vi.mock("@/lib/network", async (orig) => {
  const real = await orig<typeof import("@/lib/network")>();
  return { ...real, shouldLoadAdSdks: () => h.sdks };
});

import Layout from "@/components/layout/Layout";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthProvider } from "@/lib/auth";
import { CreditsProvider } from "@/lib/credits-context";
import { CurrencyProvider } from "@/lib/international/currency-context";
import { acceptAll, rejectAll, withdrawConsent } from "@/lib/cookie-consent";
import { setThirdPartyNetworksForTests } from "@/lib/ad-consent";
import { readAdGate } from "@/lib/ad-gate";

const PUB = "ca-pub-4906239537212380";

function adsense(settings: Record<string, unknown> = { auto_ads: true }, credentials: Record<string, unknown> = { publisher_id: PUB }) {
  return { slug: "google_adsense", is_active: true, priority: 1, settings, credentials } as unknown as DbAdProvider;
}
function monetag(credentials: Record<string, unknown> = {
  sdk_url: "https://quge5.com/88/123456",
  popunder_zone_id: "9876543",
}) {
  return { slug: "monetag", is_active: true, priority: 2, settings: {}, credentials } as unknown as DbAdProvider;
}

type Queue = unknown[] & { requestNonPersonalizedAds?: number; pauseAdRequests?: number };
const queue = () => (window as unknown as { adsbygoogle?: Queue }).adsbygoogle;
const pageLevelScript = () => document.querySelector('script[data-adsense-page-level="true"]') as HTMLScriptElement | null;
const monetagSdk = () => document.querySelector('script[data-monetag-sdk="true"]');
const monetagAuto = () => document.querySelectorAll("script[data-monetag-auto]");

let rerenderLayout: () => void = () => {};

async function renderAt(path = "/paint-calculator") {
  window.history.pushState({}, "", path);
  const tree = () => (
    <ToastProvider>
      <AuthProvider>
        <CreditsProvider>
          <CurrencyProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="*" element={<div>page</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </CurrencyProvider>
        </CreditsProvider>
      </AuthProvider>
    </ToastProvider>
  );
  let r: ReturnType<typeof render> | undefined;
  await act(async () => {
    r = render(tree());
  });
  rerenderLayout = () => r!.rerender(tree());
  // let the lazy ad runtime and the provider fetch settle
  await act(async () => {
    await new Promise((res) => setTimeout(res, 30));
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.head.querySelectorAll("script").forEach((s) => s.remove());
  document.documentElement.removeAttribute("data-ad-gate");
  delete (window as unknown as { adsbygoogle?: unknown }).adsbygoogle;
  delete (window as unknown as { __freluxAdsensePageLevelPushed?: unknown }).__freluxAdsensePageLevelPushed;
  h.auth = { isPaid: false, loading: false };
  h.providers = [adsense()];
  h.configFails = false;
  h.configUnavailable = false;
  h.sdks = true;
  setThirdPartyNetworksForTests(null);
});

afterEach(() => {
  setThirdPartyNetworksForTests(null);
  window.history.pushState({}, "", "/");
});

describe("site-wide AdSense page-level tag", () => {
  it("serves a first-time visitor who has not answered the banner, non-personalised", async () => {
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    const s = pageLevelScript()!;
    expect(s.src).toBe(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(PUB)}`);
    expect(s.async).toBe(true);
    expect(s.crossOrigin).toBe("anonymous");
    expect(queue()!.requestNonPersonalizedAds).toBe(1);
    expect(queue()!.pauseAdRequests).toBe(0);
    expect(queue()).toContainEqual({ google_ad_client: PUB, enable_page_level_ads: true, requestNonPersonalizedAds: 1 });
    expect(document.querySelectorAll('script[src*="adsbygoogle.js"]').length).toBe(1);
  });

  it("serves personalised ads once advertising cookies are accepted", async () => {
    acceptAll();
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    expect(queue()!.requestNonPersonalizedAds).toBe(0);
    expect(queue()).toContainEqual({ google_ad_client: PUB, enable_page_level_ads: true });
  });

  it("pauses requests and records why when the visitor declined advertising", async () => {
    rejectAll();
    await renderAt();
    await waitFor(() => expect(queue()?.pauseAdRequests).toBe(1));
    expect(queue()!.requestNonPersonalizedAds).toBe(1);
    expect(pageLevelScript()).toBeNull();
    expect(readAdGate()).toBe("consent-declined");
  });

  it("pushes the page-level config once per page, however often consent changes", async () => {
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    await act(async () => {
      acceptAll();
      await new Promise((res) => setTimeout(res, 30));
    });
    const pushes = queue()!.filter((e) => (e as { enable_page_level_ads?: boolean }).enable_page_level_ads);
    expect(pushes).toHaveLength(1);
    expect(document.querySelectorAll('script[src*="adsbygoogle.js"]').length).toBe(1);
    // the later grant still lifts NPA for units pushed from now on
    expect(queue()!.requestNonPersonalizedAds).toBe(0);
  });

  it.each([
    ["no-provider", () => []],
    ["display-disabled", () => [adsense({ auto_ads: true, display_ads_enabled: false })]],
    ["no-publisher", () => [adsense({ auto_ads: true }, { publisher_id: "  " })]],
    ["page-level-off", () => [adsense({ auto_ads: false, anchor_ads: false })]],
  ])("names the reason (%s) when the admin config stops the tag", async (reason, rows) => {
    h.providers = rows();
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe(reason));
    expect(pageLevelScript()).toBeNull();
  });

  it("records that the ad settings could not be loaded instead of 'not run yet'", async () => {
    h.configFails = true;
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("config-unavailable"));
    expect(pageLevelScript()).toBeNull();
  });

  it("a database error on the settings read says 'could not be loaded', not 'no provider'", async () => {
    acceptAll();
    h.configUnavailable = true;
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("config-unavailable"));
    expect(pageLevelScript()).toBeNull();
    expect(monetagSdk()).toBeNull();
  });
});

describe("who never gets ad tags", () => {
  it("a paid subscriber", async () => {
    h.auth = { isPaid: true, loading: false };
    acceptAll();
    setThirdPartyNetworksForTests(true);
    h.providers = [adsense(), monetag()];
    await renderAt();
    expect(readAdGate()).toBe("paid");
    expect(document.querySelectorAll('script[src*="adsbygoogle.js"], script[data-monetag-sdk], script[data-monetag-auto]').length).toBe(0);
  });

  it("anyone while sign-in is still resolving; a free viewer gets them once it resolves", async () => {
    h.auth = { isPaid: false, loading: true };
    await renderAt();
    expect(readAdGate()).toBe("entitlement-loading");
    expect(pageLevelScript()).toBeNull();
    h.auth = { isPaid: false, loading: false };
    await act(async () => {
      rerenderLayout();
      await new Promise((res) => setTimeout(res, 30));
    });
    await waitFor(() => expect(readAdGate()).toBe("injected"));
  });

  it("a slow or Save-Data connection", async () => {
    h.sdks = false;
    await renderAt();
    expect(readAdGate()).toBe("slow-network");
    expect(pageLevelScript()).toBeNull();
  });

  it("a viewer who upgrades after the tags went in has them removed", async () => {
    acceptAll();
    setThirdPartyNetworksForTests(true);
    h.providers = [adsense(), monetag()];
    await renderAt();
    await waitFor(() => expect(monetagSdk()).not.toBeNull());
    h.auth = { isPaid: true, loading: false };
    await act(async () => {
      rerenderLayout();
      await new Promise((res) => setTimeout(res, 30));
    });
    expect(pageLevelScript()).toBeNull();
    expect(monetagSdk()).toBeNull();
    expect(monetagAuto().length).toBe(0);
    expect(queue()!.pauseAdRequests).toBe(1);
  });
});

describe("third-party networks (Monetag)", () => {
  beforeEach(() => {
    h.providers = [adsense(), monetag()];
  });

  it("stay off while the AdSense review switch is off, even after Accept all", async () => {
    setThirdPartyNetworksForTests(false);
    acceptAll();
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    expect(monetagSdk()).toBeNull();
    expect(monetagAuto().length).toBe(0);
  });

  it("need an explicit advertising Accept when the switch is on", async () => {
    setThirdPartyNetworksForTests(true);
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    expect(monetagSdk()).toBeNull();
    await act(async () => {
      acceptAll();
      await new Promise((res) => setTimeout(res, 30));
    });
    await waitFor(() => expect(monetagSdk()).not.toBeNull());
    expect((monetagSdk() as HTMLScriptElement).src).toBe("https://quge5.com/88/123456");
    const auto = monetagAuto();
    expect(auto.length).toBe(1);
    expect(auto[0].getAttribute("data-monetag-auto")).toBe("popunder");
    expect(auto[0].getAttribute("data-zone")).toBe("9876543");
    expect(auto[0].getAttribute("data-sdk-ignore")).toBe("true");
  });

  it("are removed when the visitor later declines or withdraws advertising consent", async () => {
    setThirdPartyNetworksForTests(true);
    acceptAll();
    await renderAt();
    await waitFor(() => expect(monetagSdk()).not.toBeNull());
    await act(async () => {
      rejectAll("settings");
      await new Promise((res) => setTimeout(res, 30));
    });
    expect(monetagSdk()).toBeNull();
    expect(monetagAuto().length).toBe(0);
    expect(queue()!.pauseAdRequests).toBe(1);

    await act(async () => {
      acceptAll();
      await new Promise((res) => setTimeout(res, 30));
    });
    await waitFor(() => expect(monetagSdk()).not.toBeNull());
    await act(async () => {
      withdrawConsent();
      await new Promise((res) => setTimeout(res, 30));
    });
    expect(monetagSdk()).toBeNull();
  });

  it("refuse an SDK address that is not an https Monetag tag", async () => {
    setThirdPartyNetworksForTests(true);
    acceptAll();
    h.providers = [adsense(), monetag({ sdk_url: "javascript:alert(1)//1/123456" })];
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    expect(monetagSdk()).toBeNull();
    h.providers = [adsense(), monetag({ sdk_url: "http://quge5.com/88/123456" })];
    await act(async () => {
      acceptAll();
      await new Promise((res) => setTimeout(res, 30));
    });
    expect(monetagSdk()).toBeNull();
  });
});

describe("Adsterra site-wide Native Banner (ADS-3 switch)", () => {
  const KEY = "0123456789abcdef0123456789abcdef";
  function adsterra(settings: Record<string, unknown>) {
    return {
      slug: "adsterra",
      is_active: true,
      priority: 3,
      settings,
      credentials: { key: "zone123", native_banner_key: KEY },
    } as unknown as DbAdProvider;
  }
  const container = () => document.getElementById(`container-${KEY}`);
  const tag = () => document.querySelector('script[data-adsterra-native-sitewide="true"]') as HTMLScriptElement | null;

  beforeEach(() => {
    setThirdPartyNetworksForTests(true);
    acceptAll();
  });

  it("stays off while the admin switch is off (the default)", async () => {
    h.providers = [adsense(), adsterra({})];
    await renderAt();
    await waitFor(() => expect(readAdGate()).toBe("injected"));
    expect(container()).toBeNull();
    expect(tag()).toBeNull();
  });

  it("renders one container and one zone tag on a public page when the switch is on", async () => {
    h.providers = [adsense(), adsterra({ native_banner_sitewide: true })];
    await renderAt();
    await waitFor(() => expect(tag()).not.toBeNull());
    expect(container()).not.toBeNull();
    expect(tag()!.src).toBe(`https://www.highperformanceformat.com/${KEY}/native.js`);
    expect(document.querySelectorAll('script[data-adsterra-native-sitewide="true"]').length).toBe(1);
  });

  it("is not shown to a paid subscriber, even with the switch on", async () => {
    h.providers = [adsense(), adsterra({ native_banner_sitewide: true })];
    h.auth = { isPaid: true, loading: false };
    await renderAt();
    expect(container()).toBeNull();
    expect(tag()).toBeNull();
  });

  it("is not shown to a visitor who declined advertising, even with the switch on", async () => {
    h.providers = [adsense(), adsterra({ native_banner_sitewide: true })];
    rejectAll("settings");
    await renderAt();
    await waitFor(() => expect(readAdGate()).not.toBeNull());
    expect(container()).toBeNull();
    expect(tag()).toBeNull();
  });
});

describe("admin routes", () => {
  it("never load ad SDKs", async () => {
    await renderAt("/admin/ads");
    expect(readAdGate()).toBe("admin-route");
    expect(pageLevelScript()).toBeNull();
  });
});
