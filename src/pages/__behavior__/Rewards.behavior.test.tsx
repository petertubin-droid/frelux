import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S8: the Rewards page as a signed-in member uses it. Only
// Supabase table reads, auth, the ad probe and the redeem call are mocked;
// the page, CreditsProvider and every @/lib/credits read are real.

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
vi.mock("@/lib/ad-config", () => ({
  hasRewardedAdProvider: vi.fn().mockResolvedValue(true),
  fetchAdConfig: vi.fn().mockResolvedValue({ providers: [] }),
  logAdEvent: vi.fn().mockResolvedValue(undefined),
}));

const redeem = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("@/lib/credits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/credits")>();
  return { ...actual, redeemReward: (...a: unknown[]) => redeem.fn(...a) };
});

import Rewards from "@/pages/Rewards";
import { CreditsProvider } from "@/lib/credits-context";
import { ToastProvider } from "@/components/ui/Toast";

const wallet = {
  user_id: "u-1",
  balance: 137,
  total_earned: 200,
  total_spent: 63,
};
const catalogue = [
  {
    id: "r1",
    reward_key: "pdf_export",
    name: "PDF Export",
    description: "One branded PDF export",
    reward_type: "pdf_export",
    credit_cost: 50,
    is_enabled: true,
    sort_order: 1,
  },
  {
    id: "r2",
    reward_key: "premium_week",
    name: "Premium Week",
    description: "Seven days of Premium",
    reward_type: "premium_week",
    credit_cost: 500,
    is_enabled: true,
    sort_order: 2,
  },
];
const spend = {
  id: "t-1",
  user_id: "u-1",
  amount: -15,
  type: "spend",
  reason: "Color Consultant",
  balance_after: 137,
  created_at: "2026-12-20T09:00:00Z",
};

function openPage(path = "/rewards") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <CreditsProvider>
          <Rewards />
        </CreditsProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

const redeemButton = (name: string) => {
  const card = screen.getByRole("heading", { name }).closest("div.rounded-2xl");
  return within(card as HTMLElement).getByRole("button");
};

describe("Rewards page (site-wide batch S8)", () => {
  beforeEach(() => {
    reads.length = 0;
    redeem.fn.mockReset();
    auth.current = {
      user: { id: "u-1" },
      session: { access_token: "tok", user: { email: "m@example.com" } },
      loading: false,
    };
    tables.current = {
      credit_wallets: { data: wallet, error: null },
      activity_streaks: {
        data: { user_id: "u-1", current_streak: 3, longest_streak: 9 },
        error: null,
      },
      reward_catalogue: { data: catalogue, error: null },
      credit_transactions: { data: [spend], error: null },
      weekly_missions: {
        data: {
          id: "m1",
          week_start: "2026-12-14",
          week_end: "2026-12-20",
          is_active: true,
          mission_config: {
            reward_credits: 40,
            tasks: [
              { key: "estimate", label: "Run 3 estimates", target: 3 },
              { key: "share", label: "Share a quote", target: 1 },
            ],
          },
        },
        error: null,
      },
      user_mission_progress: {
        data: [
          { task_key: "estimate", progress: 3, completed: true },
          { task_key: "share", progress: 0, completed: false },
        ],
        error: null,
      },
      rewarded_ad_credit_config: { data: null, error: null },
      rewarded_ad_credit_events: { data: [], error: null },
      token_purchase_config: { data: null, error: null },
    };
  });

  it("signed out: asks the visitor to sign in and reads nothing", () => {
    auth.current = { user: null, session: null, loading: false };
    openPage();
    expect(
      screen.getByRole("link", { name: "Create Free Account" }),
    ).toHaveAttribute("href", "/login?redirect=/rewards");
    expect(screen.queryByText(/FRELUX Credits$/)).not.toBeInTheDocument();
    expect(reads).toHaveLength(0);
  });

  it("shows the balance, streak, mission and which rewards the member can afford", async () => {
    openPage();
    expect(await screen.findByText("137")).toBeInTheDocument();
    expect(screen.getByText(/Earned:\s*200/)).toBeInTheDocument();
    expect(screen.getByText(/Best:\s*9 days/)).toBeInTheDocument();
    // 1 of 2 tasks done → 50%.
    expect(screen.getByText("1/2 completed")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    await screen.findByRole("heading", { name: "PDF Export" });
    expect(redeemButton("PDF Export")).toHaveTextContent("Redeem");
    expect(redeemButton("PDF Export")).toBeEnabled();
    // 500 − 137 = 363 short.
    expect(redeemButton("Premium Week")).toHaveTextContent("Need 363 more");
    expect(redeemButton("Premium Week")).toBeDisabled();
  });

  it("a fast double tap on Redeem sends one redemption, then confirms it", async () => {
    let finish: (v: unknown) => void = () => {};
    redeem.fn.mockReturnValue(new Promise((r) => (finish = r)));
    openPage();
    await screen.findByRole("heading", { name: "PDF Export" });
    await waitFor(() => expect(redeemButton("PDF Export")).toBeEnabled());
    const button = redeemButton("PDF Export");
    // Both taps land before React re-renders with the button disabled.
    act(() => {
      button.click();
      button.click();
    });
    expect(redeem.fn).toHaveBeenCalledTimes(1);
    expect(redeem.fn.mock.calls[0][0]).toBe("tok");
    expect(redeem.fn.mock.calls[0][1]).toBe("pdf_export");
    expect(await screen.findByText(/Processing/)).toBeInTheDocument();
    await act(async () => finish({ success: true, newBalance: 87 }));
    expect(await screen.findByText("Reward Unlocked!")).toBeInTheDocument();
    expect(redeemButton("PDF Export")).toHaveTextContent("Redeem");
  });

  it("a refused or failed redemption is named and the button comes back", async () => {
    redeem.fn.mockResolvedValueOnce({
      success: false,
      error: "insufficient_credits",
    });
    openPage();
    await screen.findByRole("heading", { name: "PDF Export" });
    await waitFor(() => expect(redeemButton("PDF Export")).toBeEnabled());
    fireEvent.click(redeemButton("PDF Export"));
    expect(await screen.findByText("Insufficient credits")).toBeInTheDocument();
    await waitFor(() =>
      expect(redeemButton("PDF Export")).toHaveTextContent("Redeem"),
    );
    // A thrown network error used to leave "Processing..." up for good.
    redeem.fn.mockRejectedValueOnce(new Error("Network down"));
    fireEvent.click(redeemButton("PDF Export"));
    expect(await screen.findByText("Redemption failed")).toBeInTheDocument();
    expect(screen.getByText("Network down")).toBeInTheDocument();
    await waitFor(() => expect(redeemButton("PDF Export")).toBeEnabled());
  });

  it("a failed balance read is not a balance of 0, and Try again recovers", async () => {
    tables.current.credit_wallets = {
      data: null,
      error: { message: "timeout" },
    };
    openPage();
    expect(
      await screen.findByText("We could not load your balance."),
    ).toBeInTheDocument();
    await screen.findByRole("heading", { name: "PDF Export" });
    // Not "Need 50 more": the member may well have the credits.
    expect(redeemButton("PDF Export")).toHaveTextContent("Balance not loaded");
    expect(redeemButton("PDF Export")).toBeDisabled();
    expect(screen.queryByText(/Need \d+ more/)).not.toBeInTheDocument();

    tables.current.credit_wallets = { data: wallet, error: null };
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("137")).toBeInTheDocument();
    await waitFor(() => expect(redeemButton("PDF Export")).toBeEnabled());
  });

  it("a new member with no wallet row has 0 and sees what each reward needs", async () => {
    tables.current.credit_wallets = { data: null, error: null };
    openPage();
    await screen.findByRole("heading", { name: "PDF Export" });
    await waitFor(() =>
      expect(redeemButton("PDF Export")).toHaveTextContent("Need 50 more"),
    );
    expect(
      screen.queryByText("We could not load your balance."),
    ).not.toBeInTheDocument();
  });

  it("a failed catalogue read says so with Try again; an empty one says none on offer", async () => {
    tables.current.reward_catalogue = {
      data: null,
      error: { message: "boom" },
    };
    openPage();
    expect(
      await screen.findByText("Rewards could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No rewards available.")).not.toBeInTheDocument();
    tables.current.reward_catalogue = { data: [], error: null };
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("No rewards available."),
    ).toBeInTheDocument();
  });

  it("History lists credit movements", async () => {
    openPage("/rewards?tab=history");
    expect(await screen.findByText("Color Consultant")).toBeInTheDocument();
    expect(screen.getByText("-15")).toBeInTheDocument();
  });

  it("History read failure is named", async () => {
    tables.current.credit_transactions = {
      data: null,
      error: { message: "x" },
    };
    openPage("/rewards?tab=history");
    expect(
      await screen.findByText("Your credit history could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No transactions yet/)).not.toBeInTheDocument();
  });

  it("counts every ad watched today against a daily limit above 10", async () => {
    const today = new Date().toISOString().slice(0, 10);
    tables.current.rewarded_ad_credit_config = {
      data: { is_enabled: true, daily_earn_limit: 15, credits_per_ad: 5 },
      error: null,
    };
    tables.current.rewarded_ad_credit_events = {
      data: Array.from({ length: 12 }, (_, i) => ({
        id: `e${i}`,
        status: "completed",
        created_at: `${today}T0${i % 10}:00:00Z`,
      })),
      error: null,
    };
    openPage();
    expect(
      await screen.findByText("Today: 12 / 15 ads watched"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Watch Ad \(\+5\)/ }),
    ).toBeEnabled();
  });
});
