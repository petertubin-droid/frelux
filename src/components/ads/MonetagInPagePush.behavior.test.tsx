/**
 * Batch ADS-9: Monetag In-Page Push behaviour.
 *
 * Admin -> Ads saves the push zone as `inpage_push_zone_id`; Layout's
 * site-wide auto zones read that key too. These tests pin which zone the
 * push tag serves, that only one push tag reaches the page, and that the tag
 * leaves when consent is withdrawn.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor, act } from "@testing-library/react";

const fetchAdConfig = vi.fn();
const canServeProviderAds = vi.fn();
const shouldLoadAdSdks = vi.fn();
const consentListeners: Array<() => void> = [];

vi.mock("@/lib/ad-config", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ad-config")>("@/lib/ad-config");
  return { ...actual, fetchAdConfig: () => fetchAdConfig() };
});
vi.mock("@/lib/ad-consent", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ad-consent")>(
      "@/lib/ad-consent",
    );
  return {
    ...actual,
    canServeProviderAds: (slug: string) => canServeProviderAds(slug),
    onConsentChange: (fn: () => void) => {
      consentListeners.push(fn);
      return () => {
        const i = consentListeners.indexOf(fn);
        if (i >= 0) consentListeners.splice(i, 1);
      };
    },
  };
});
vi.mock("@/lib/network", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/network")>("@/lib/network");
  return { ...actual, shouldLoadAdSdks: () => shouldLoadAdSdks() };
});
const authState = { isPaid: false, loading: false };
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ ...authState }) }));

import { MonetagInPagePush } from "./MonetagInPagePush";
import { getMonetagPushZone } from "@/lib/monetag-rewarded";
import {
  purgeThirdPartyAdTags,
  THIRD_PARTY_SITEWIDE_TAG_SELECTORS,
} from "@/lib/ad-entitlement";
import type { DbAdProvider } from "@/types/database";

const placement = {
  id: "p1",
  placement_key: "calculator_push",
  placement_name: "Monetag in-page push",
  is_active: true,
  display_rules: { mobile: true, desktop: true },
};

function monetag(
  credentials: Record<string, unknown>,
  settings: Record<string, unknown> = {},
  extra: Record<string, unknown> = {},
) {
  return {
    id: "m1",
    slug: "monetag",
    name: "Monetag",
    is_active: true,
    credentials,
    settings,
    ...extra,
  } as unknown as DbAdProvider;
}

const pushTags = () =>
  Array.from(document.querySelectorAll("script[data-frelux-monetag-push]"));
const settle = () => new Promise((r) => setTimeout(r, 15));

beforeEach(async () => {
  const { setThirdPartyNetworksForTests } = await import("@/lib/ad-consent");
  setThirdPartyNetworksForTests(true);
  authState.isPaid = false;
  authState.loading = false;
  sessionStorage.clear();
  document.head.innerHTML = "";
  consentListeners.length = 0;
  canServeProviderAds.mockReturnValue(true);
  shouldLoadAdSdks.mockReturnValue(true);
});
afterEach(() => vi.clearAllMocks());

describe("which zone the push tag serves", () => {
  it("serves the In-Page Push Zone ID saved in Admin -> Ads, not the display zone", async () => {
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: "1111111", inpage_push_zone_id: "2222222" })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await waitFor(() => expect(pushTags()).toHaveLength(1));
    expect(pushTags()[0].getAttribute("data-zone")).toBe("2222222");
  });

  it("still honours the older push_zone_id spelling", () => {
    expect(getMonetagPushZone(monetag({ zone_id: "1111111", push_zone_id: "3333333" }))).toBe("3333333");
    expect(getMonetagPushZone(monetag({ zone_id: "1111111" }, { push_zone: "4444444" }))).toBe("4444444");
  });

  it("falls back to the display zone only when no push zone is set", () => {
    expect(getMonetagPushZone(monetag({ zone_id: " 9876543 " }))).toBe("9876543");
    expect(getMonetagPushZone(monetag({ zone_id: "", inpage_push_zone_id: "  " }))).toBeNull();
  });

  it("a malformed push zone serves nothing rather than the display zone", async () => {
    expect(getMonetagPushZone(monetag({ zone_id: "1111111", inpage_push_zone_id: "abc123" }))).toBeNull();
    expect(getMonetagPushZone(monetag({ zone_id: "1111111", inpage_push_zone_id: "123" }))).toBeNull();
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: "1111111", inpage_push_zone_id: "12-34" })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await settle();
    expect(pushTags()).toHaveLength(0);
  });

  it("a non-numeric display zone is never put into a tag", async () => {
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: '"><img src=x>' })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await settle();
    expect(pushTags()).toHaveLength(0);
  });
});

describe("switches", () => {
  it("Monetag display ads switched off in Admin means no push", async () => {
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: "1111111", inpage_push_zone_id: "2222222" }, { display_ads_enabled: false })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await settle();
    expect(pushTags()).toHaveLength(0);
  });

  it("an inactive Monetag provider serves no push", async () => {
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: "1111111", inpage_push_zone_id: "2222222" }, {}, { is_active: false })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await settle();
    expect(pushTags()).toHaveLength(0);
  });
});

describe("one push tag per page", () => {
  it("does not add a second push tag when Layout already injected the push auto zone", async () => {
    const auto = document.createElement("script");
    auto.setAttribute("data-monetag-auto", "inpage_push");
    auto.setAttribute("data-zone", "2222222");
    document.head.appendChild(auto);
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ zone_id: "1111111", inpage_push_zone_id: "2222222" })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await settle();
    expect(pushTags()).toHaveLength(0);
    expect(document.querySelectorAll("script[data-zone]")).toHaveLength(1);
  });
});

describe("consent withdrawal", () => {
  it("a Reject after Accept takes the push tag back out", async () => {
    fetchAdConfig.mockResolvedValue({
      providers: [monetag({ inpage_push_zone_id: "2222222" })],
      placements: [placement],
    });
    render(<MonetagInPagePush />);
    await waitFor(() => expect(pushTags()).toHaveLength(1));
    canServeProviderAds.mockReturnValue(false);
    act(() => consentListeners.forEach((fn) => fn()));
    expect(pushTags()).toHaveLength(0);
  });

  it("Layout's Monetag consent purge also removes the push tag", () => {
    expect(THIRD_PARTY_SITEWIDE_TAG_SELECTORS.monetag).toContain(
      "script[data-frelux-monetag-push]",
    );
    const s = document.createElement("script");
    s.setAttribute("data-frelux-monetag-push", "2222222");
    document.head.appendChild(s);
    expect(purgeThirdPartyAdTags("monetag")).toBe(1);
    expect(pushTags()).toHaveLength(0);
  });
});
