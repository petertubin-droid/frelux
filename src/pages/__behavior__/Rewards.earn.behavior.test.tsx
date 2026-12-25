import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S8b: the Rewards page's earning and buying flows (Watch Ad,
// Buy Tokens and the return from card checkout). Supabase table reads, auth,
// the ad probe, the ad bridges, the ad verify call and the checkout start /
// verify calls stand in; the page, CreditsProvider and the rest of
// @/lib/credits and @/lib/token-purchase are real.

type Result = { data: unknown; error: { message: string } | null };
const tables = vi.hoisted(() => ({ current: {} as Record<string, Result> }));
const reads = vi.hoisted(() => [] as string[]);

vi.mock("@/lib/supabase-lazy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase-lazy")>();
  const from = (table: string) => {
    reads.push(table);
    let limit: number | null = null;
    const result = () => {
      const r = tables.current[table] ?? { data: [], error: null };
      // Honour .limit() as the database would.
      if (limit !== null && Array.isArray(r.data))
        return Promise.resolve({ ...r, data: r.data.slice(0, limit) });
      return Promise.resolve(r);
    };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "range", "eq", "gt", "is"])
      q[m] = () => q;
    q.limit = (n: number) => {
      limit = n;
      return q;
    };
    q.maybeSingle = result;
    q.single = result;
    q.then = (ok: (r: Result) => unknown, bad: (e: unknown) => unknown) =>
      result().then(ok, bad);
    return q;
  };
  return {
    ...actual,
    isSupabaseConfigured: true,
    getSupabase: async () => ({ from }),
  };
});

const auth = vi.hoisted(() => ({
  current: {
    user: null as null | { id: string },
    session: null as null | { access_token: string; user: { email: string } },
    loading: false,
  },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
const ads = vi.hoisted(() => ({
  providers: [] as { slug: string; is_active: boolean; priority: number }[],
  bridges: {} as Record<string, ReturnType<typeof vi.fn>>,
  verify: vi.fn(),
}));
vi.mock("@/lib/ad-config", () => ({
  hasRewardedAdProvider: vi.fn().mockResolvedValue(true),
  fetchAdConfig: vi.fn(async () => ({ providers: ads.providers })),
  logAdEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/rewarded-bridges", () => ({
  getCreditRewardCandidates: (p: unknown[]) => p,
  REWARDED_AD_BRIDGES: new Proxy(
    {},
    { get: (_t, slug: string) => ads.bridges[slug] },
  ),
}));
vi.mock("@/lib/credits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/credits")>();
  return {
    ...actual,
    verifyRewardedAd: (...a: unknown[]) => ads.verify(...a),
  };
});
const checkout = vi.hoisted(() => ({ init: vi.fn(), verify: vi.fn() }));
vi.mock("@/lib/token-purchase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/token-purchase")>();
  return {
    ...actual,
    initializeTokenPurchase: (...a: unknown[]) => checkout.init(...a),
    verifyTokenPurchase: (...a: unknown[]) => checkout.verify(...a),
  };
});

import Rewards from "@/pages/Rewards";
import { CreditsProvider } from "@/lib/credits-context";
import { ToastProvider } from "@/components/ui/Toast";

const wallet = { user_id: "u-1", balance: 137, total_earned: 200, total_spent: 63 };
const today = () => new Date().toISOString().slice(0, 10);

function openPage() {
  return render(
    <MemoryRouter initialEntries={["/rewards"]}>
      <ToastProvider>
        <CreditsProvider>
          <Rewards />
        </CreditsProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

const watchButton = () => screen.findByRole("button", { name: /Watch Ad \(\+5\)/ });

describe("Rewards: earning and buying (site-wide batch S8b)", () => {
  beforeEach(() => {
    reads.length = 0;
    window.history.replaceState({}, "", "/rewards");
    ads.providers = [{ slug: "ayet_studios", is_active: true, priority: 1 }];
    ads.bridges = {};
    ads.verify.mockReset();
    checkout.init.mockReset();
    checkout.verify.mockReset();
    auth.current = {
      user: { id: "u-1" },
      session: { access_token: "tok", user: { email: "m@example.com" } },
      loading: false,
    };
    tables.current = {
      credit_wallets: { data: { ...wallet }, error: null },
      reward_catalogue: { data: [], error: null },
      credit_transactions: { data: [], error: null },
      weekly_missions: { data: null, error: null },
      rewarded_ad_credit_config: {
        data: { is_enabled: true, daily_earn_limit: 3, credits_per_ad: 5 },
        error: null,
      },
      rewarded_ad_credit_events: { data: [], error: null },
      token_purchase_config: {
        data: { id: 1, token_amount: 10, price_kobo: 50000, is_enabled: true },
        error: null,
      },
      token_purchase_prices: { data: [], error: null },
    };
  });

  it("a fast double tap on Watch Ad plays one ad, then adds the 5 credits it earned", async () => {
    let finish: (v: unknown) => void = () => {};
    ads.bridges.ayet_studios = vi.fn(() => new Promise((r) => (finish = r)));
    openPage();
    const button = await watchButton();
    await waitFor(() => expect(button).toBeEnabled());
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(ads.bridges.ayet_studios).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Verifying/)).toBeInTheDocument();
    // The server credited 5: 137 + 5 = 142.
    tables.current.credit_wallets = { data: { ...wallet, balance: 142 }, error: null };
    await act(async () =>
      finish({ mode: "video", verifiedCreditsEarned: 5, verifiedBalance: 142 }),
    );
    expect(await screen.findByText("+5 Credits!")).toBeInTheDocument();
    expect(await screen.findByText("142")).toBeInTheDocument();
    expect(ads.bridges.ayet_studios).toHaveBeenCalledTimes(1);
  });

  it("every provider failing names the last reason and gives the button back", async () => {
    ads.providers = [
      { slug: "ayet_studios", is_active: true, priority: 1 },
      { slug: "backup", is_active: true, priority: 2 },
    ];
    ads.bridges.ayet_studios = vi.fn().mockRejectedValue(new Error("No fill"));
    ads.bridges.backup = vi.fn().mockRejectedValue(new Error("Ad blocked by the browser"));
    openPage();
    const button = await watchButton();
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText("Ad failed")).toBeInTheDocument();
    expect(screen.getByText("Ad blocked by the browser")).toBeInTheDocument();
    expect(ads.bridges.ayet_studios).toHaveBeenCalledTimes(1);
    expect(ads.bridges.backup).toHaveBeenCalledTimes(1);
    expect(ads.verify).not.toHaveBeenCalled();
    expect(await watchButton()).toBeEnabled();
  });

  it("another provider's ad is checked by the server, and its daily-limit answer is shown", async () => {
    ads.providers = [{ slug: "backup", is_active: true, priority: 1 }];
    ads.bridges.backup = vi.fn().mockResolvedValue({ mode: "video", estimatedPrice: 0.01 });
    ads.verify.mockResolvedValue({ success: false, code: "DAILY_LIMIT", error: "You reached 3 ads today." });
    openPage();
    const button = await watchButton();
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText("You reached 3 ads today.")).toBeInTheDocument();
    const [slug, eventId, tool, meta] = ads.verify.mock.calls[0];
    expect(slug).toBe("backup");
    expect(eventId).toMatch(/^ad_u-1_\d+$/);
    expect(tool).toBe("earn_credits");
    expect(meta).toEqual({ ad_mode: "video", estimated_price: 0.01 });
    expect(screen.queryByText(/Credits!$/)).not.toBeInTheDocument();
  });

  it("3 of 3 ads today: the button says the limit is reached and cannot be tapped", async () => {
    tables.current.rewarded_ad_credit_events = {
      data: [0, 1, 2].map((i) => ({ id: `e${i}`, status: "completed", created_at: `${today()}T0${i}:00:00Z` })),
      error: null,
    };
    openPage();
    expect(await screen.findByText("Today: 3 / 3 ads watched")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Daily limit reached/ })).toBeDisabled();
  });

  it("the counter follows the server's UTC day and says when it resets", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T23:30:00Z"));
    try {
      tables.current.rewarded_ad_credit_events = {
        data: [
          { id: "y", status: "completed", created_at: "2026-12-24T23:50:00Z" },
          ...["09", "12", "18"].map((h) => ({ id: `e${h}`, status: "completed", created_at: `2026-12-25T${h}:00:00Z` })),
        ],
        error: null,
      };
      openPage();
      // Yesterday's 23:50 UTC ad is not counted; today's three are, so the
      // limit holds until the server's day ends, as award_ad_credits does.
      expect(await screen.findByText("Today: 3 / 3 ads watched")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Daily limit reached/ })).toBeDisabled();
      expect(screen.getByText(/^Resets (today|tomorrow) at /)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a fast double tap on Buy Tokens starts one checkout; a refused start is named and the button comes back", async () => {
    let finish: (v: unknown) => void = () => {};
    checkout.init.mockReturnValue(new Promise((r) => (finish = r)));
    openPage();
    expect(await screen.findByText(/Buy 10 Tokens, ₦500/)).toBeInTheDocument();
    const button = screen.getByRole("button", { name: /Buy Tokens/ });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(checkout.init).toHaveBeenCalledTimes(1));
    expect(checkout.init.mock.calls[0][0]).toBe("m@example.com");
    expect(checkout.init.mock.calls[0][1]).toBe("u-1");
    expect(await screen.findByText(/Redirecting/)).toBeInTheDocument();
    await act(async () => finish({ success: false, error: "Paystack is not configured." }));
    expect(await screen.findByText("Couldn't start checkout")).toBeInTheDocument();
    expect(screen.getByText("Paystack is not configured.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Buy Tokens/ })).toBeEnabled();
    expect(checkout.init).toHaveBeenCalledTimes(1);
  });

  it("back from checkout: the payment is verified once, tokens are announced and the address is cleaned", async () => {
    window.history.replaceState({}, "", "/rewards?token_purchase=verify&ref=PSK_123");
    checkout.verify.mockResolvedValue({ verified: true, tokens: 10 });
    openPage();
    expect(await screen.findByText("Tokens added!")).toBeInTheDocument();
    expect(screen.getByText("10 tokens were added to your balance.")).toBeInTheDocument();
    expect(checkout.verify).toHaveBeenCalledTimes(1);
    expect(checkout.verify).toHaveBeenCalledWith("PSK_123", "paystack");
    expect(window.location.search).toBe("");
  });

  it("back from Flutterwave unpaid: says so, reading tx_ref and the gateway", async () => {
    window.history.replaceState({}, "", "/rewards?token_purchase=verify&tx_ref=FLW_9&gw=flutterwave");
    checkout.verify.mockResolvedValue({ verified: false });
    openPage();
    expect(await screen.findByText("Payment not completed")).toBeInTheDocument();
    expect(checkout.verify).toHaveBeenCalledWith("FLW_9", "flutterwave");
  });

  it("back from checkout when the check itself fails: says it could not confirm yet, not silence", async () => {
    window.history.replaceState({}, "", "/rewards?token_purchase=verify&ref=PSK_404");
    checkout.verify.mockRejectedValue(new Error("Network down"));
    openPage();
    expect(await screen.findByText("Could not confirm the payment yet")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Buy Tokens/ })).toBeEnabled();
  });
});
