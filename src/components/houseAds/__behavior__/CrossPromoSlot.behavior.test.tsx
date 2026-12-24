/**
 * CrossPromoSlot as a visitor meets it (batch ADS-5). The real component and
 * the real house-promo settings parser run; only the ad-config fetch, the
 * auth state and analytics stand in.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { DbAdProvider } from "@/types/database";

const auth = { isPaid: false, loading: false };
vi.mock("@/lib/auth", () => ({ useAuthSafe: () => auth }));
vi.mock("@/lib/ad-config", () => ({
  fetchAdConfig: vi.fn(),
  clearAdConfigCache: vi.fn(),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import { fetchAdConfig } from "@/lib/ad-config";
import { track } from "@/lib/analytics";
import CrossPromoSlot, {
  __resetCrossPromoInterstitial,
  buildPromoItems,
} from "@/components/houseAds/CrossPromoSlot";
import {
  housePromoConfigFrom,
  normalizeBaseUrl,
  safeHttpUrl,
} from "@/lib/house-promo";

function provider(settings: Record<string, unknown>): DbAdProvider {
  return {
    id: "house-1",
    name: "House Cross-Promo",
    slug: "house_cross_promo",
    provider_type: "native",
    is_active: true,
    priority: 99,
    credentials: {},
    settings,
    is_system: true,
    created_at: "",
    updated_at: "",
  } as DbAdProvider;
}
const serve = (settings: Record<string, unknown>) =>
  vi.mocked(fetchAdConfig).mockResolvedValue({
    providers: [provider(settings)],
    placements: [],
  } as never);

const partner = {
  id: "p1",
  enabled: true,
  label: "BuildMart",
  url: "buildmart.example.com/cement",
  blurb: "Cement delivered same day",
  owner_name: "BuildMart Ltd",
};

// Promo links open real sites; keep the test DOM from navigating.
const stopNavigation = (e: Event) => e.preventDefault();
document.addEventListener("click", stopNavigation);

beforeEach(() => {
  auth.isPaid = false;
  auth.loading = false;
  vi.mocked(fetchAdConfig).mockReset();
  vi.mocked(track).mockReset();
  sessionStorage.clear();
  __resetCrossPromoInterstitial();
});
afterEach(() => vi.useRealTimers());

describe("who sees it", () => {
  it("a free visitor sees the unit, labelled Sponsored", async () => {
    serve({ format: "display" });
    render(<CrossPromoSlot source="learn_article_mid" />);
    const unit = await screen.findByRole("complementary", {
      name: "Sponsored",
    });
    expect(unit).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Heartsyncx" }).length,
    ).toBeGreaterThan(0);
  });

  it("a paid subscriber sees nothing (the ad-free promise covers house promos)", async () => {
    auth.isPaid = true;
    serve({ format: "display" });
    const { container } = render(<CrossPromoSlot source="learn_article_mid" />);
    await waitFor(() => expect(fetchAdConfig).toHaveBeenCalled());
    await act(async () => {});
    expect(container.innerHTML).toBe("");
  });

  it("nothing shows while paid status is still loading", async () => {
    auth.loading = true;
    serve({ format: "card" });
    const { container } = render(<CrossPromoSlot />);
    await waitFor(() => expect(fetchAdConfig).toHaveBeenCalled());
    await act(async () => {});
    expect(container.innerHTML).toBe("");
  });
});

describe("honest labelling", () => {
  it("Why this ad? explains a sister-site promo and carries no copied AdChoices mark", async () => {
    serve({ format: "native" });
    render(<CrossPromoSlot />);
    // wait for this test's native unit (settings are cached across renders)
    await screen.findByRole("link", { name: /Read more on/ });
    const why = screen.getByRole("button", { name: "Why this ad?" });
    expect(why.getAttribute("aria-expanded")).toBe("false");
    const note = why
      .closest("aside")!
      .querySelector<HTMLElement>(
        `[id="${why.getAttribute("aria-controls")}"]`,
      )!;
    expect(note.hidden).toBe(true);
    fireEvent.click(why);
    expect(why.getAttribute("aria-expanded")).toBe("true");
    expect(note.hidden).toBe(false);
    expect(note.textContent).toMatch(/sister site from the team behind FRELUX/);
    expect(
      document.querySelector(
        '[title*="AdChoices"], [title^="Why this ad? Ads by"]',
      ),
    ).toBeNull();
  });

  it("an external partner promo names who paid for it", async () => {
    serve({ format: "native", external_promos: [partner] });
    render(<CrossPromoSlot slotIndex={5} />);
    await screen.findByRole("link", {
      name: "Read more on buildmart.example.com",
    });
    fireEvent.click(screen.getByRole("button", { name: "Why this ad?" }));
    expect(screen.getByText(/Paid promotion by BuildMart Ltd/)).toBeTruthy();
  });
});

describe("links", () => {
  it("every destination is a real sponsored link that opens in a new tab and is tracked", async () => {
    serve({ format: "card", base_url: "heartsyncx.com/" });
    render(<CrossPromoSlot slotIndex={0} source="learn_article_end" />);
    await screen.findByRole("complementary", { name: "Sponsored" });
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    for (const a of links) {
      expect(a.getAttribute("href")).toMatch(/^https:\/\/heartsyncx\.com\//);
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("sponsored noopener noreferrer");
    }
    fireEvent.click(links[1]);
    expect(track).toHaveBeenCalledWith("cross_promo_click", {
      target_site: "heartsyncx",
      target_url: "https://heartsyncx.com/ai-copilot",
      promo_slot: "learn_article_end",
    });
  });

  it("a javascript:, data: or hostless partner address is dropped, never rendered", () => {
    const settings = housePromoConfigFrom([
      provider({
        format: "card",
        external_promos: [
          { ...partner, id: "x1", label: "Bad 1", url: "javascript:alert(1)" },
          { ...partner, id: "x2", label: "Bad 2", url: "data:text/html,hi" },
          { ...partner, id: "x3", label: "Bad 3", url: "localhost" },
          {
            ...partner,
            id: "x4",
            label: "Bad 4",
            url: "https://user:pw@evil.example",
          },
          partner,
        ],
      }),
    ])!;
    const external = buildPromoItems(settings).filter(
      (i) => i.site === "external",
    );
    expect(external.map((i) => i.label)).toEqual(["BuildMart"]);
    expect(external[0].url).toBe("https://buildmart.example.com/cement");
    expect(safeHttpUrl("ftp://files.example.com")).toBeNull();
    expect(normalizeBaseUrl("javascript:alert(1)")).toBe(
      "https://heartsyncx.netlify.app",
    );
  });

  it("a negative slot index still renders a promo instead of crashing", async () => {
    serve({ format: "native" });
    render(<CrossPromoSlot slotIndex={-1} />);
    // -1 wraps to the last sister destination
    expect(
      (await screen.findAllByRole("link", { name: "Premium" })).length,
    ).toBeGreaterThan(0);
  });
});

describe("interstitial", () => {
  it("opens once as a labelled dialog after 5 s, focuses Close, and Escape closes it", async () => {
    serve({ format: "interstitial" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <>
        <CrossPromoSlot slotIndex={1} source="a" />
        <CrossPromoSlot slotIndex={2} source="b" />
      </>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    const dialogs = await screen.findAllByRole("dialog");
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0].getAttribute("aria-modal")).toBe("true");
    expect(
      screen.getByRole("dialog", { name: "Relationship articles" }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Close ad" }),
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      sessionStorage.getItem("frelux_cross_promo_interstitial_shown"),
    ).toBe("1");
  });
});
