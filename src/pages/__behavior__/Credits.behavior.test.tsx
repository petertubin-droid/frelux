import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S3: the FRELUX Credits page as a signed-in member opens it.
// Only Supabase (table reads), auth and the ad-provider probe are mocked; the
// page, CreditsWallet and the @/lib/credits lookups are real.

type Result = { data: unknown; error: { message: string } | null };
const tables = vi.hoisted(() => ({ current: {} as Record<string, Result> }));
const reads = vi.hoisted(
  () => [] as Array<{ table: string; filters: unknown[] }>,
);

vi.mock("@/lib/supabase-lazy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase-lazy")>();
  const from = (table: string) => {
    const entry = { table, filters: [] as unknown[] };
    reads.push(entry);
    const result = () =>
      Promise.resolve(tables.current[table] ?? { data: [], error: null });
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "range", "limit"]) q[m] = () => q;
    q.eq = (col: string, val: unknown) => {
      entry.filters.push([col, val]);
      return q;
    };
    q.maybeSingle = result;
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
  current: { user: null as null | { id: string }, loading: false },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
vi.mock("@/lib/ad-config", () => ({
  hasRewardedAdProvider: vi.fn().mockResolvedValue(false),
  fetchAdConfig: vi.fn().mockResolvedValue({ providers: [] }),
  logAdEvent: vi.fn().mockResolvedValue(undefined),
}));

import CreditsPage from "@/pages/Credits";

const wallet = {
  user_id: "u-1",
  balance: 137,
  total_earned: 200,
  total_spent: 63,
};
const spend = {
  id: "t-1",
  user_id: "u-1",
  amount: -15,
  type: "spend",
  reason: "Color Consultant",
  balance_after: 137,
  created_at: "2026-12-20T09:00:00Z",
};

function openPage() {
  return render(
    <MemoryRouter>
      <CreditsPage />
    </MemoryRouter>,
  );
}

describe("FRELUX Credits page (site-wide batch S3)", () => {
  beforeEach(() => {
    reads.length = 0;
    auth.current = { user: { id: "u-1" }, loading: false };
    tables.current = {
      credit_wallets: { data: wallet, error: null },
      credit_transactions: { data: [spend], error: null },
      rewarded_ad_credit_config: { data: null, error: null },
      rewarded_ad_credit_events: { data: [], error: null },
    };
  });

  it("signed out: asks the visitor to sign in and reads nothing", () => {
    auth.current = { user: null, loading: false };
    openPage();
    expect(
      screen.getByText(
        "Sign in to view your FRELUX Credits and start earning.",
      ),
    ).toBeInTheDocument();
    // The signed-out prompt carries the page's h1 (a11y audit item 24), but
    // no balance is read or shown.
    expect(
      screen.getByRole("heading", { level: 1, name: "FRELUX Credits" }),
    ).toBeInTheDocument();
    expect(reads).toHaveLength(0);
  });

  it("while auth is resolving shows neither the sign-in prompt nor a balance", () => {
    auth.current = { user: null, loading: true };
    openPage();
    expect(screen.queryByText(/Sign in to view/)).not.toBeInTheDocument();
    expect(screen.queryByText("137")).not.toBeInTheDocument();
  });

  it("signed in: shows the member's own balance, earned and spent", async () => {
    openPage();
    expect(
      screen.getByRole("heading", { name: "FRELUX Credits" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("137")).toBeInTheDocument();
    expect(screen.getByText(/Earned:\s*200/)).toBeInTheDocument();
    expect(screen.getByText(/Spent:\s*63/)).toBeInTheDocument();
    const walletRead = reads.find((r) => r.table === "credit_wallets");
    expect(walletRead?.filters).toContainEqual(["user_id", "u-1"]);
    // Ads switched off in config: no Watch Ad button.
    expect(
      screen.queryByRole("button", { name: /Watch Ad/ }),
    ).not.toBeInTheDocument();
  });

  it("Transactions tab lists where credits went", async () => {
    openPage();
    await screen.findByText("137");
    fireEvent.click(screen.getByRole("button", { name: "Transactions" }));
    expect(screen.getByText("Color Consultant")).toBeInTheDocument();
    expect(screen.getByText(/-15/)).toBeInTheDocument();
  });

  it("new member with no wallet row: balance 0 and an empty history", async () => {
    tables.current.credit_wallets = { data: null, error: null };
    tables.current.credit_transactions = { data: [], error: null };
    openPage();
    expect(await screen.findByText("0")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Transactions" }));
    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
  });

  it("a failed balance lookup is not shown as a balance of 0, and Try again reloads it", async () => {
    tables.current.credit_wallets = {
      data: null,
      error: { message: "timeout" },
    };
    openPage();
    const alert = await screen.findByRole("alert");
    expect(
      within(alert).getByText("We could not load your balance."),
    ).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(screen.queryByText(/Earned:/)).not.toBeInTheDocument();

    tables.current.credit_wallets = { data: wallet, error: null };
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("137")).toBeInTheDocument();
  });

  it("a failed history lookup is not shown as 'No transactions yet'", async () => {
    tables.current.credit_transactions = {
      data: null,
      error: { message: "timeout" },
    };
    openPage();
    await screen.findByText("137");
    fireEvent.click(screen.getByRole("button", { name: "Transactions" }));
    expect(
      screen.getByText(
        "We could not load your transactions. Try again shortly.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("No transactions yet")).not.toBeInTheDocument();
  });
});
