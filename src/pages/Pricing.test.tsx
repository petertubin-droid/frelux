import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ market: { marketCode: marketState.code } }),
  };
});
vi.mock("@/lib/international/market-suggest", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-suggest")>();
  return { ...actual, detectMarketCode: () => originState.code };
});
vi.mock("@/lib/subscription-pricing", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/subscription-pricing")>();
  return {
    ...actual,
    loadLocalSubscriptionPrices: vi.fn(async () => localRowsState),
  };
});

// The device check talks to Google, so the page tests answer for it.
vi.mock("@/lib/payments/google-pay", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/payments/google-pay")>();
  return {
    ...actual,
    isGooglePayReadyOnDevice: vi.fn(async () => deviceState.ready),
  };
});

const storeBilling = vi.hoisted(() => ({
  purchase: vi.fn(),
  restore: vi.fn(async () => {}),
}));
vi.mock("@/lib/payments/store-billing", () => ({
  getStoreBilling: () => (window.Capacitor ? storeBilling : null),
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

const marketState = { code: "US" };
/** Whether the fake device can show Google Pay. */
const deviceState = { ready: true };
const originState = { code: null as string | null };
const localRowsState: {
  market_code: string;
  plan: string;
  billing_cycle: string;
  currency: string;
  price_minor: number;
}[] = [];

const NG_ROWS = [
  {
    market_code: "NG",
    plan: "pro",
    billing_cycle: "monthly",
    currency: "NGN",
    price_minor: 500000,
  },
  {
    market_code: "NG",
    plan: "pro",
    billing_cycle: "yearly",
    currency: "NGN",
    price_minor: 5000000,
  },
  {
    market_code: "NG",
    plan: "premium",
    billing_cycle: "monthly",
    currency: "NGN",
    price_minor: 1500000,
  },
  {
    market_code: "NG",
    plan: "premium",
    billing_cycle: "yearly",
    currency: "NGN",
    price_minor: 15000000,
  },
  {
    market_code: "NG",
    plan: "enterprise",
    billing_cycle: "monthly",
    currency: "NGN",
    price_minor: 5000000,
  },
  {
    market_code: "NG",
    plan: "enterprise",
    billing_cycle: "yearly",
    currency: "NGN",
    price_minor: 50000000,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  marketState.code = "US";
  originState.code = "US";
  localRowsState.length = 0;
  deviceState.ready = true;
});

async function renderPage() {
  const Comp = (await import("@/pages/Pricing")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("Pricing", () => {
  it("renders without crashing", async () => {
    const { container } = await renderPage();
    expect(container.innerHTML).not.toBe("");
  });
});

describe("Pricing, USD plans and billing toggle", () => {
  it("shows monthly dollar prices by default", async () => {
    const { getByTestId } = await renderPage();
    expect(getByTestId("plan-price-free").textContent).toBe("$0");
    expect(getByTestId("plan-price-pro").textContent).toBe("$4.99");
    expect(getByTestId("plan-price-premium").textContent).toBe("$9.99");
    expect(getByTestId("plan-price-enterprise").textContent).toBe("$49.99");
  });

  it("switches every card to annual prices when Yearly is selected", async () => {
    const { getByTestId, getByRole, container } = await renderPage();
    fireEvent.click(getByRole("tab", { name: /yearly/i }));
    expect(getByTestId("plan-price-pro").textContent).toBe("$49.99");
    expect(getByTestId("plan-price-premium").textContent).toBe("$99.99");
    expect(getByTestId("plan-price-enterprise").textContent).toBe("$499.99");
    expect(getByTestId("plan-price-free").textContent).toBe("$0");
    // The toggle is a real state change, not a label swap on one card.
    expect(container.textContent).toContain("/yr");
  });

  it("marks Premium as Most Popular and no other plan", async () => {
    const { getAllByText, container } = await renderPage();
    expect(getAllByText("Most Popular")).toHaveLength(1);
    const badge = getAllByText("Most Popular")[0];
    const card = badge.closest("div.relative");
    expect(card?.textContent).toContain("Premium");
  });

  it("shows dollar prices to a dollar market, with no naira on the cards", async () => {
    const { container } = await renderPage();
    const cards = container.textContent ?? "";
    expect(cards).toContain("$4.99");
    expect(cards).not.toContain("₦");
  });

  it("keeps the Nigerian naira list, with no dollar anchor on the cards", async () => {
    marketState.code = "NG";
    originState.code = "NG";
    localRowsState.push(...NG_ROWS);
    const { getByTestId, queryByTestId, container } = await renderPage();
    await vi.waitFor(() => {
      expect(getByTestId("plan-price-pro").textContent).toContain("5,000");
    });
    expect(getByTestId("plan-price-pro").getAttribute("data-currency")).toBe(
      "NGN",
    );
    expect(container.textContent).toContain("15,000");
    expect(container.textContent).toContain("50,000");
    // Nigeria's list is the naira price, not a dollar conversion.
    expect(queryByTestId("plan-usd-pro")).toBeNull();
  });

  it("shows dollars to a visitor abroad who selects Nigeria", async () => {
    marketState.code = "NG";
    originState.code = "US";
    localRowsState.push(...NG_ROWS);
    const { getByTestId, container } = await renderPage();
    expect(getByTestId("plan-price-pro").textContent).toContain("$4.99");
    expect(container.textContent).not.toContain("₦");
  });

  it("shows dollars when the browser gives no country signal", async () => {
    marketState.code = "NG";
    originState.code = null;
    localRowsState.push(...NG_ROWS);
    const { getByTestId, container } = await renderPage();
    expect(getByTestId("plan-price-pro").textContent).toContain("$4.99");
    expect(container.textContent).not.toContain("₦");
  });
});

describe("Pricing, crypto portal and retired BTCPay option", () => {
  it("offers NOWPayments as the crypto portal and does not offer BTCPay", async () => {
    const { getByRole, queryByRole } = await renderPage();
    const cryptoBtn = getByRole("radio", { name: /crypto/i });
    expect(cryptoBtn).toBeInTheDocument();
    expect(cryptoBtn).not.toBeDisabled();
    expect(queryByRole("radio", { name: /btcpay|bitcoin/i })).toBeNull();
  });

  it("displays canonical crypto prices (USD) when Crypto gateway is selected even in local market", async () => {
    marketState.code = "NG";
    originState.code = "NG";
    localRowsState.push(...NG_ROWS);
    const { getByTestId, getByRole } = await renderPage();

    // In local market, initially shows NGN prices
    await vi.waitFor(() => {
      expect(getByTestId("plan-price-pro").textContent).toContain("5,000");
    });

    // Switch to crypto gateway
    const cryptoBtn = getByRole("radio", { name: /crypto/i });
    fireEvent.click(cryptoBtn);

    // Should now display canonical crypto pricing in USD (.99)
    await vi.waitFor(() => {
      expect(getByTestId("plan-price-pro").textContent).toBe("$4.99");
      expect(getByTestId("plan-price-pro").getAttribute("data-currency")).toBe("USD");
    });
  });
});

describe("Pricing, Google Pay option", () => {
  it("offers Google Pay on a card gateway and withdraws it on the crypto rail", async () => {
    const { findByTestId, getByRole, queryByTestId } = await renderPage();
    expect(await findByTestId("google-pay-option")).toBeInTheDocument();
    fireEvent.click(getByRole("radio", { name: /crypto/i }));
    await vi.waitFor(() =>
      expect(queryByTestId("google-pay-option")).toBeNull(),
    );
  });

  it("turns on once the device says it can pay", async () => {
    const { findByTestId } = await renderPage();
    const pill = await findByTestId("google-pay-option");
    fireEvent.click(pill);
    await vi.waitFor(() =>
      expect(pill.getAttribute("aria-pressed")).toBe("true"),
    );
  });

  it("explains instead of pressing when the device cannot pay", async () => {
    deviceState.ready = false;
    const { findByTestId, findByText } = await renderPage();
    const pill = await findByTestId("google-pay-option");
    fireEvent.click(pill);
    expect(
      await findByText(/Google Pay isn't available here/i),
    ).toBeInTheDocument();
    expect(pill.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Pricing inside the store app", () => {
  beforeEach(async () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
    const { resetAppModeForTests } = await import("@/lib/app-mode");
    resetAppModeForTests();
    const { useAuth } = await import("@/lib/auth");
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "u-1", email: "a@b.co" },
      loading: false,
    } as never);
    storeBilling.purchase.mockReset();
    storeBilling.restore.mockClear();
  });
  afterEach(async () => {
    delete window.Capacitor;
    const { resetAppModeForTests } = await import("@/lib/app-mode");
    sessionStorage.clear();
    resetAppModeForTests();
    const { useAuth } = await import("@/lib/auth");
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: false } as never);
  });

  it("says plans are billed through Google Play and offers no web payment method", async () => {
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId("app-purchase-note")).toHaveTextContent(
      "Plans in the app are billed through Google Play",
    );
    expect(queryByTestId("gateway-selector")).toBeNull();
  });

  it("a paid plan's button buys it through the store, not Paystack", async () => {
    storeBilling.purchase.mockResolvedValue({ ok: true, plan: "premium", paidUntil: "2027-01-27T00:00:00Z" });
    const { getAllByRole, findByText } = await renderPage();
    fireEvent.click(getAllByRole("button", { name: /Premium plan/ })[0]);
    expect(await findByText("Plan active")).toBeInTheDocument();
    expect(storeBilling.purchase).toHaveBeenCalledWith("premium", "monthly", "u-1");
  });

  it("a cancelled store sheet shows no error", async () => {
    storeBilling.purchase.mockResolvedValue({ ok: false, cancelled: true, error: "Purchase cancelled." });
    const { getAllByRole, queryByText } = await renderPage();
    fireEvent.click(getAllByRole("button", { name: /Premium plan/ })[0]);
    await vi.waitFor(() => expect(storeBilling.purchase).toHaveBeenCalled());
    expect(queryByText("Purchase not completed")).toBeNull();
  });

  it("a purchase the server couldn't confirm is reported", async () => {
    storeBilling.purchase.mockResolvedValue({ ok: false, error: "This purchase belongs to another FRELUX account." });
    const { getAllByRole, findByText } = await renderPage();
    fireEvent.click(getAllByRole("button", { name: /Premium plan/ })[0]);
    expect(await findByText("This purchase belongs to another FRELUX account.")).toBeInTheDocument();
  });

  it("Restore purchases asks the store again", async () => {
    const { getByRole, findByText } = await renderPage();
    fireEvent.click(getByRole("button", { name: "Restore purchases" }));
    expect(await findByText("Purchases checked")).toBeInTheDocument();
    expect(storeBilling.restore).toHaveBeenCalledWith("u-1");
  });
});
