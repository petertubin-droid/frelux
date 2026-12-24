/**
 * Admin → Credits & Rewarded Ads (`/admin/credits-ads`).
 *
 * Pins what each save sends and when it must refuse: the ad config boxes
 * used to snap a cleared value to 1 (clear + "5" saved 15), RLS refusals
 * were reported as saved, token prices took more decimals than the
 * currency has, and a thrown read left the spinner up forever.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

const m = vi.hoisted(() => ({
  wallets: vi.fn(),
  transactions: vi.fn(),
  features: vi.fn(),
  adConfig: vi.fn(),
  adEvents: vi.fn(),
  aiUsage: vi.fn(),
  updateFeature: vi.fn(),
  updateAd: vi.fn(),
  adjust: vi.fn(),
  tokenConfig: vi.fn(),
  updateTokenConfig: vi.fn(),
  purchases: vi.fn(),
  prices: vi.fn(),
  savePrice: vi.fn(),
  totals: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: { id: "admin-1" }, loading: false }),
}));
vi.mock("@/lib/credits", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  adminGetAllWallets: m.wallets,
  adminGetAllTransactions: m.transactions,
  adminGetAllFeatureCosts: m.features,
  adminGetRewardedAdConfig: m.adConfig,
  adminGetAllAdCreditEvents: m.adEvents,
  adminGetAllAiFeatureUsage: m.aiUsage,
  adminUpdateFeatureCost: m.updateFeature,
  adminUpdateAdConfig: m.updateAd,
  adminAdjustCreditsV2: m.adjust,
  adminGetCreditOverviewTotals: m.totals,
}));
vi.mock("@/lib/token-purchase", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  adminGetTokenPurchaseConfig: m.tokenConfig,
  adminUpdateTokenPurchaseConfig: m.updateTokenConfig,
  adminGetTokenPurchases: m.purchases,
  adminGetTokenPrices: m.prices,
  adminSaveTokenPrice: m.savePrice,
}));

const FEATURE = {
  id: "feat-1",
  feature_key: "floor_plan",
  feature_name: "Floor Plan AI",
  description: "Draws a plan",
  credit_cost: 5,
  requires_credits: true,
  ad_unlock_enabled: false,
  ad_unlock_credits: 0,
  daily_usage_limit: 0,
  is_enabled: true,
  sort_order: 0,
};
const AD_CONFIG = {
  id: 1,
  credits_per_ad: 3,
  daily_earn_limit: 10,
  cooldown_seconds: 30,
  min_interval_seconds: 60,
  is_enabled: true,
};
const USER = "3f2c1a9e-8b7d-4c6e-9f10-112233445566";

beforeEach(() => {
  vi.clearAllMocks();
  m.wallets.mockResolvedValue([]);
  m.transactions.mockResolvedValue([]);
  m.features.mockResolvedValue([{ ...FEATURE }]);
  m.adConfig.mockResolvedValue({ ...AD_CONFIG });
  m.adEvents.mockResolvedValue([]);
  m.aiUsage.mockResolvedValue([]);
  m.updateFeature.mockResolvedValue(true);
  m.updateAd.mockResolvedValue(true);
  m.adjust.mockResolvedValue({ success: true, newBalance: 40 });
  m.tokenConfig.mockResolvedValue({
    id: 1,
    token_amount: 50,
    price_kobo: 500000,
    is_enabled: true,
  });
  m.updateTokenConfig.mockResolvedValue(true);
  m.purchases.mockResolvedValue([]);
  m.prices.mockResolvedValue([]);
  m.savePrice.mockResolvedValue(true);
  // Default: the totals function is not deployed, so the page sums rows.
  m.totals.mockResolvedValue(null);
});

async function renderPage() {
  const Page = (await import("@/pages/admin/AdminCreditsAds")).default;
  render(
    <MemoryRouter>
      <ToastProvider>
        <Page />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function openTab(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole("button", { name }));
}

async function retype(
  user: ReturnType<typeof userEvent.setup>,
  input: HTMLElement,
  value: string,
) {
  await user.clear(input);
  if (value) await user.type(input, value);
}

describe("AdminCreditsAds — loading", () => {
  it("a thrown read shows an error and Try again instead of spinning forever", async () => {
    const user = userEvent.setup();
    m.wallets.mockRejectedValueOnce(new Error("network down"));
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load credits and ads data (network down).",
    );
    expect(screen.queryByText("Total Issued")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Total Issued")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says when totals only cover the latest 100 wallets", async () => {
    m.wallets.mockResolvedValue(
      Array.from({ length: 100 }, (_, i) => ({
        id: `w${i}`,
        user_id: `u${i}`,
        balance: 1,
        total_earned: 2,
        total_spent: 1,
      })),
    );
    await renderPage();
    expect(
      await screen.findByText(
        /totals cover the 100 most recently updated wallets only/,
      ),
    ).toBeInTheDocument();
  });

  it("no partial-totals note when every wallet fits on the page", async () => {
    await renderPage();
    await screen.findByText("Total Issued");
    expect(screen.queryByText(/most recently updated wallets only/)).toBeNull();
  });
});

function statValue(label: string): string {
  const card = screen.getByText(label).closest("div")?.parentElement;
  return card?.querySelector("p")?.textContent ?? "";
}

function fullPage<T>(make: (i: number) => T): T[] {
  return Array.from({ length: 100 }, (_, i) => make(i));
}

describe("AdminCreditsAds — exact overview totals", () => {
  // 100 loaded rows of each kind; the platform really has 2,431 wallets.
  const loadedWallets = fullPage((i) => ({
    id: `w${i}`,
    user_id: `u${i}`,
    balance: 1,
    total_earned: 2,
    total_spent: 1,
  }));
  const loadedAds = fullPage((i) => ({
    id: `e${i}`,
    user_id: `u${i}`,
    ad_provider: "admob",
    ad_event_id: `ad${i}`,
    credits_awarded: 3,
    status: "completed",
    created_at: "2026-12-24T08:00:00Z",
  }));
  const TOTALS = {
    walletCount: 2431,
    totalIssued: 1_250_400,
    totalConsumed: 987_650,
    adsCompleted: 18_204,
    creditsFromAds: 54_612,
  };

  it("shows the server totals for every wallet and ad, not the latest 100", async () => {
    m.wallets.mockResolvedValue(loadedWallets);
    m.adEvents.mockResolvedValue(loadedAds);
    m.totals.mockResolvedValue(TOTALS);
    await renderPage();
    await screen.findByText("Total Issued");
    // Summing the loaded rows would give 200 / 100 / 100 / 300.
    expect(statValue("Total Issued")).toBe((1_250_400).toLocaleString());
    expect(statValue("Total Consumed")).toBe((987_650).toLocaleString());
    expect(statValue("Ads Completed")).toBe((18_204).toLocaleString());
    expect(statValue("Credits from Ads")).toBe((54_612).toLocaleString());
    expect(
      screen.getByText(
        `Totals across all ${(2431).toLocaleString()} wallets and every completed ad.`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/most recently updated wallets only/)).toBeNull();
    expect(screen.queryByText(/latest 100 ad events only/)).toBeNull();
  });

  it("server zeros are shown as zeros, not replaced by row sums", async () => {
    m.wallets.mockResolvedValue([
      { id: "w1", user_id: "u1", balance: 5, total_earned: 9, total_spent: 4 },
    ]);
    m.totals.mockResolvedValue({
      walletCount: 1,
      totalIssued: 0,
      totalConsumed: 0,
      adsCompleted: 0,
      creditsFromAds: 0,
    });
    await renderPage();
    await screen.findByText("Total Issued");
    expect(statValue("Total Issued")).toBe("0");
    expect(screen.getByText("Totals across all 1 wallet and every completed ad.")).toBeInTheDocument();
  });

  it("without the database function, sums the loaded rows and says they are partial", async () => {
    m.wallets.mockResolvedValue(loadedWallets);
    m.adEvents.mockResolvedValue(loadedAds);
    await renderPage();
    await screen.findByText("Total Issued");
    expect(statValue("Total Issued")).toBe("200");
    expect(statValue("Credits from Ads")).toBe("300");
    expect(screen.getByText(/latest 100 ad events only/)).toBeInTheDocument();
    expect(screen.queryByText(/Totals across all/)).toBeNull();
  });

  it("a failed totals read shows the error with Try again, never zero totals", async () => {
    const user = userEvent.setup();
    m.totals.mockRejectedValueOnce(
      new Error("Could not read credit totals: admin access required"),
    );
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not read credit totals: admin access required",
    );
    expect(screen.queryByText("Total Issued")).toBeNull();
    m.totals.mockResolvedValueOnce(TOTALS);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Total Issued");
    expect(statValue("Total Issued")).toBe((1_250_400).toLocaleString());
  });

  it("totals are read again after a manual credit adjustment", async () => {
    const user = userEvent.setup();
    m.totals.mockResolvedValue(TOTALS);
    await renderPage();
    await screen.findByText("Total Issued");
    const before = m.totals.mock.calls.length;
    m.totals.mockResolvedValue({ ...TOTALS, totalIssued: 1_250_450 });
    await openTab(user, "User Balances");
    await retype(user, screen.getByLabelText("User ID (UUID)"), USER);
    await retype(user, screen.getByLabelText("Amount (+/-)"), "50");
    await retype(user, screen.getByLabelText("Reason (required)"), "Goodwill");
    await user.click(screen.getByRole("button", { name: /Adjust Credits/i }));
    await screen.findByText("Credits adjusted. New balance: 40");
    await waitFor(() => expect(m.totals.mock.calls.length).toBeGreaterThan(before));
    await openTab(user, "Overview");
    await waitFor(() =>
      expect(statValue("Total Issued")).toBe((1_250_450).toLocaleString()),
    );
  });
});

describe("AdminCreditsAds — rewarded ad config", () => {
  it("clearing Credits per Ad and typing 5 saves 5, not 15", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Ad Config");
    await retype(user, screen.getByLabelText("Credits per Ad"), "5");
    await retype(user, screen.getByLabelText("Daily Earn Limit"), "20");
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );

    await screen.findByText("Ad config updated");
    expect(m.updateAd).toHaveBeenCalledWith({
      credits_per_ad: 5,
      daily_earn_limit: 20,
      cooldown_seconds: 30,
      min_interval_seconds: 60,
      is_enabled: true,
    });
  });

  it("refuses fractional credits and negative intervals", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Ad Config");
    await retype(user, screen.getByLabelText("Credits per Ad"), "2.5");
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );
    expect(
      await screen.findByText(
        "Credits per ad must be a whole number, at least 1.",
      ),
    ).toBeInTheDocument();

    await retype(user, screen.getByLabelText("Credits per Ad"), "2");
    await retype(user, screen.getByLabelText("Cooldown (seconds)"), "-10");
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );
    expect(
      await screen.findByText(
        "Cooldown must be a whole number of seconds, 0 or more.",
      ),
    ).toBeInTheDocument();
    expect(m.updateAd).not.toHaveBeenCalled();
  });

  it("a refused write is reported as not saved", async () => {
    const user = userEvent.setup();
    m.updateAd.mockResolvedValue(false);
    await renderPage();
    await openTab(user, "Ad Config");
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );
    expect(
      await screen.findByText("Failed to update config"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nothing was saved/)).toBeInTheDocument();
    expect(screen.queryByText("Ad config updated")).toBeNull();
  });

  it("the on/off box is named for what it switches", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Ad Config");
    const box = screen.getByRole("checkbox", { name: "Rewarded Ads Enabled" });
    await user.click(box);
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );
    await screen.findByText("Ad config updated");
    expect(m.updateAd.mock.calls[0][0].is_enabled).toBe(false);
  });

  it("a missing config row says so instead of an empty tab", async () => {
    const user = userEvent.setup();
    m.adConfig.mockResolvedValue(null);
    await renderPage();
    await openTab(user, "Ad Config");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The rewarded ad configuration could not be read",
    );
  });
});

describe("AdminCreditsAds — AI feature costs", () => {
  it("refuses a negative credit cost", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "AI Feature Costs");
    await retype(user, screen.getByLabelText("Credit cost in tokens"), "-3");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        "Credit cost must be a whole number of credits, 0 or more.",
      ),
    ).toBeInTheDocument();
    expect(m.updateFeature).not.toHaveBeenCalled();
  });

  it("saves only the editable columns, with the typed cost", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "AI Feature Costs");
    await retype(user, screen.getByLabelText("Credit cost in tokens"), "8");
    await retype(user, screen.getByLabelText("Feature Name"), "  Plan AI  ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Feature cost updated");
    expect(m.updateFeature).toHaveBeenCalledWith("feat-1", {
      feature_name: "Plan AI",
      description: "Draws a plan",
      credit_cost: 8,
      daily_usage_limit: 0,
      requires_credits: true,
      ad_unlock_enabled: false,
      is_enabled: true,
    });
  });

  it("a refused feature save does not claim success", async () => {
    const user = userEvent.setup();
    m.updateFeature.mockResolvedValue(false);
    await renderPage();
    await openTab(user, "AI Feature Costs");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Failed to update")).toBeInTheDocument();
    expect(screen.queryByText("Feature cost updated")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });
});

describe("AdminCreditsAds — international token prices", () => {
  const priceBox = (code: string) =>
    screen.getByLabelText(`Token price (${code})`);
  const save = (code: string) =>
    screen.getByRole("button", { name: `Save ${code} price` });

  it("saves a valid USD price", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Token Shop");
    await retype(user, priceBox("USD"), "12.5");
    await user.click(save("USD"));
    expect(await screen.findByText("USD price saved.")).toBeInTheDocument();
    expect(m.savePrice).toHaveBeenCalledWith("USD", 12.5, 1);
  });

  it("refuses more decimals than the currency has", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Token Shop");
    await retype(user, priceBox("USD"), "12.345");
    await user.click(save("USD"));
    expect(
      await screen.findByText("USD allows at most 2 decimal places."),
    ).toBeInTheDocument();

    await retype(user, priceBox("JPY"), "1500.5");
    await user.click(save("JPY"));
    expect(
      await screen.findByText("JPY has no minor units: enter a whole amount."),
    ).toBeInTheDocument();
    expect(m.savePrice).not.toHaveBeenCalled();
  });

  it("refuses a negative price instead of quietly deactivating it", async () => {
    const user = userEvent.setup();
    await renderPage();
    await openTab(user, "Token Shop");
    await retype(user, priceBox("EUR"), "-4");
    await user.click(save("EUR"));
    expect(
      await screen.findByText(/EUR price cannot be negative/),
    ).toBeInTheDocument();
    expect(m.savePrice).not.toHaveBeenCalled();
  });

  it("an emptied price deactivates that currency, and says so", async () => {
    const user = userEvent.setup();
    m.prices.mockResolvedValue([
      { pack_id: 1, currency_code: "GBP", price_minor: 900, is_active: true },
    ]);
    await renderPage();
    await openTab(user, "Token Shop");
    expect(priceBox("GBP")).toHaveValue(9);
    await retype(user, priceBox("GBP"), "");
    await user.click(save("GBP"));
    expect(
      await screen.findByText("GBP price deactivated."),
    ).toBeInTheDocument();
    expect(m.savePrice).toHaveBeenCalledWith("GBP", 0, 1);
  });

  it("shows and edits only the Starter pack's prices, not another pack's", async () => {
    const user = userEvent.setup();
    m.prices.mockResolvedValue([
      { pack_id: 2, currency_code: "USD", price_minor: 4900, is_active: true },
      { pack_id: 1, currency_code: "USD", price_minor: 1500, is_active: true },
      { pack_id: 2, currency_code: "EUR", price_minor: 4500, is_active: true },
    ]);
    await renderPage();
    await openTab(user, "Token Shop");
    // Pack 2's $49 must not overwrite the Starter pack's $15 in the box,
    // and pack 2's EUR price must not appear as if the Starter pack had one.
    expect(priceBox("USD")).toHaveValue(15);
    expect(priceBox("EUR")).toHaveValue(null);
  });

  it("a refused price read shows an error instead of empty price boxes", async () => {
    m.prices.mockRejectedValueOnce(
      new Error("Could not read token prices: permission denied"),
    );
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "permission denied",
    );
    expect(screen.queryByRole("tab", { name: "Token Shop" })).toBeNull();
  });

  it("a refused token shop save is reported as not saved", async () => {
    const user = userEvent.setup();
    m.updateTokenConfig.mockResolvedValue(false);
    await renderPage();
    await openTab(user, "Token Shop");
    await user.click(screen.getByRole("button", { name: "Save Token Shop" }));
    expect(
      await screen.findByText("Failed to update token shop"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Token shop updated")).toBeNull();
  });
});

describe("AdminCreditsAds — manual credit adjustment", () => {
  async function fill(
    user: ReturnType<typeof userEvent.setup>,
    id: string,
    amount: string,
    reason: string,
  ) {
    await openTab(user, "User Balances");
    await retype(user, screen.getByLabelText("User ID (UUID)"), id);
    await retype(user, screen.getByLabelText("Amount (+/-)"), amount);
    await retype(user, screen.getByLabelText("Reason (required)"), reason);
  }
  const adjustButton = () =>
    screen.getByRole("button", { name: /Adjust Credits/i });

  it("refuses a zero adjustment and a non-UUID user id", async () => {
    const user = userEvent.setup();
    await renderPage();
    await fill(user, USER, "0", "Goodwill");
    await user.click(adjustButton());
    expect(
      await screen.findByText(
        "Amount must be a whole number of credits, not 0",
      ),
    ).toBeInTheDocument();

    await retype(user, screen.getByLabelText("User ID (UUID)"), "john@x.com");
    await retype(user, screen.getByLabelText("Amount (+/-)"), "10");
    await user.click(adjustButton());
    expect(
      await screen.findByText("User ID must be the user's UUID"),
    ).toBeInTheDocument();
    expect(m.adjust).not.toHaveBeenCalled();
  });

  it("sends the trimmed id and a negative amount, then clears the form", async () => {
    const user = userEvent.setup();
    await renderPage();
    await fill(user, `  ${USER} `, "-15", " Refund reversal ");
    await user.click(adjustButton());
    expect(
      await screen.findByText("Credits adjusted. New balance: 40"),
    ).toBeInTheDocument();
    expect(m.adjust).toHaveBeenCalledWith(USER, -15, "Refund reversal");
    await waitFor(() =>
      expect(screen.getByLabelText("User ID (UUID)")).toHaveValue(""),
    );
  });

  it("a thrown adjustment is reported and the button works again", async () => {
    const user = userEvent.setup();
    m.adjust.mockRejectedValueOnce(new Error("boom"));
    await renderPage();
    await fill(user, USER, "5", "Goodwill");
    await user.click(adjustButton());
    expect(
      await screen.findByText("Failed to adjust credits"),
    ).toBeInTheDocument();
    expect(adjustButton()).toBeEnabled();
    // Form kept so the admin can retry without retyping.
    expect(screen.getByLabelText("User ID (UUID)")).toHaveValue(USER);
  });
});
