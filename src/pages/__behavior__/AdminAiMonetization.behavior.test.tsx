import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Admin > AI Monetization, driven against an in-memory site_settings row.

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  row: null as Row | null,
  loadError: null as null | { message: string },
  loadThrows: false,
  updateError: null as null | { message: string },
  updateThrows: false,
  updates: [] as { payload: Row; id: unknown }[],
  pendingUpdate: null as null | ((result: { error: { message: string } | null }) => void),
}));

function baseRow(over: Row = {}): Row {
  return {
    id: "settings-1",
    ai_enabled: true,
    ai_access_mode: "free",
    ai_daily_free_uses: 3,
    ai_rewarded_enabled: false,
    ai_paid_enabled: false,
    ai_paid_price: 9.99,
    ai_paid_currency: "USD",
    ai_reset_period: "daily",
    ai_admin_override: true,
    payment_gateway: null,
    payment_provider_configured: false,
    premium_subscriptions_enabled: false,
    ...over,
  };
}

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "site_settings") {
        throw new Error(`Unexpected table: ${table}`);
      }
      return {
        select: () => ({
          limit: () => ({
            maybeSingle: async () => {
              if (state.loadThrows) throw new Error("Network offline");
              return {
                data: state.row ? { ...state.row } : null,
                error: state.loadError,
              };
            },
          }),
        }),
        update: (payload: Row) => ({
          eq: async (_col: string, id: unknown) => {
            state.updates.push({ payload, id });
            if (state.pendingUpdate) {
              return new Promise<{ error: { message: string } | null }>((resolve) => {
                state.pendingUpdate = resolve;
              });
            }
            if (state.updateThrows) throw new Error("Save network drop");
            if (state.updateError) return { error: state.updateError };
            if (state.row && state.row.id === id) {
              state.row = { ...state.row, ...payload };
            }
            return { error: null };
          },
        }),
      };
    },
  },
}));

import AdminAiMonetization, {
  checkPaymentProviderConfigured,
} from "@/pages/admin/AdminAiMonetization";

function openPage() {
  return render(
    <MemoryRouter>
      <AdminAiMonetization />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.row = baseRow();
  state.loadError = null;
  state.loadThrows = false;
  state.updateError = null;
  state.updateThrows = false;
  state.updates = [];
  state.pendingUpdate = null;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("checkPaymentProviderConfigured", () => {
  it("evaluates explicit flags, known gateways, subscriptions, and missing data", () => {
    expect(checkPaymentProviderConfigured(null)).toBe(false);
    expect(checkPaymentProviderConfigured(undefined)).toBe(false);
    expect(checkPaymentProviderConfigured({ payment_provider_configured: true })).toBe(true);
    expect(checkPaymentProviderConfigured({ premium_subscriptions_enabled: true })).toBe(true);
    for (const gw of ["paystack", "flutterwave", "nowpayments", "btcpay", "stripe"] as const) {
      expect(
        checkPaymentProviderConfigured({
          payment_provider_configured: false,
          payment_gateway: gw,
        }),
      ).toBe(true);
    }
    expect(
      checkPaymentProviderConfigured({
        payment_provider_configured: false,
        payment_gateway: undefined,
      }),
    ).toBe(false);
    expect(checkPaymentProviderConfigured({})).toBe(true);
  });
});

describe("Admin AI monetization", () => {
  it("shows loading, then surfaces database errors and missing settings rows honestly", async () => {
    state.loadError = { message: "permission denied for table site_settings" };
    const { unmount } = openPage();
    expect(screen.getByText("Fetching AI settings.")).toBeInTheDocument();
    expect(await screen.findByText("Couldn't load settings")).toBeInTheDocument();
    expect(screen.getByText("permission denied for table site_settings")).toBeInTheDocument();
    unmount();

    state.loadError = null;
    state.row = null;
    openPage();
    expect(await screen.findByText("No settings row found.")).toBeInTheDocument();
  });

  it("blocks Paid mode and disables paid inputs when no payment provider is configured", async () => {
    const user = userEvent.setup();
    state.row = baseRow({
      ai_access_mode: "free",
      payment_provider_configured: false,
      payment_gateway: null,
    });
    openPage();

    const paidButton = await screen.findByRole("button", { name: /^Paid/i });
    expect(paidButton).toHaveTextContent(/not ready/i);
    expect(screen.getByLabelText(/Price/i)).toBeDisabled();
    expect(screen.getByLabelText(/Currency/i)).toBeDisabled();
    expect(screen.getByLabelText(/Payment Gateway/i)).toBeDisabled();

    await user.click(paidButton);
    expect(await screen.findByText("No payment provider connected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/i })).toBeDisabled();

    // Switching back to Free + Rewarded clears the lockout and allows saving.
    await user.click(screen.getByRole("button", { name: /^Free \+ Rewarded/i }));
    expect(screen.queryByText("No payment provider connected")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/i })).toBeEnabled();
  });

  it("refuses enabling the Paid users toggle without a configured payment provider", async () => {
    const user = userEvent.setup();
    state.row = baseRow({
      ai_paid_enabled: false,
      payment_provider_configured: false,
      payment_gateway: null,
    });
    openPage();

    const paidToggle = await screen.findByLabelText("Paid users");
    await user.click(paidToggle);

    expect(
      await screen.findByText(
        "Cannot enable Paid access, no payment provider is configured. Connect a payment provider first.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load settings")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/i })).toBeInTheDocument();
    expect(state.updates).toHaveLength(0);
  });

  it("persists global, access mode, daily limit, reset period, rewarded, and override changes", async () => {
    const user = userEvent.setup();
    openPage();

    const aiToggle = await screen.findByLabelText("AI enabled");
    await user.click(aiToggle); // true -> false
    await user.click(screen.getByRole("button", { name: /^Rewarded Access/i }));

    const freeUses = screen.getByLabelText(/Daily free AI uses/i);
    await user.clear(freeUses);
    await user.type(freeUses, "12");
    await user.selectOptions(screen.getByLabelText(/Usage reset period/i), "hourly");
    await user.click(screen.getByLabelText("Rewarded users")); // false -> true
    await user.click(screen.getByLabelText("Admin override")); // true -> false

    await user.click(screen.getByRole("button", { name: /Save changes/i }));
    await waitFor(() => expect(state.updates).toHaveLength(1));
    expect(state.updates[0]).toEqual({
      id: "settings-1",
      payload: {
        ai_enabled: false,
        ai_access_mode: "rewarded",
        ai_daily_free_uses: 12,
        ai_rewarded_enabled: true,
        ai_paid_enabled: false,
        ai_paid_price: 9.99,
        ai_paid_currency: "USD",
        ai_reset_period: "hourly",
        ai_admin_override: false,
        payment_gateway: "paystack",
        payment_provider_configured: false,
      },
    });
    expect(await screen.findByText("AI settings saved.")).toBeInTheDocument();
  });

  it("lets admins configure paid price, currency, and gateway when a provider is ready, keeping custom currencies and disabling BTCPay", async () => {
    const user = userEvent.setup();
    state.row = baseRow({
      ai_access_mode: "paid",
      ai_paid_enabled: false,
      ai_paid_price: 15,
      ai_paid_currency: "CHF",
      payment_gateway: null,
      payment_provider_configured: true,
    });
    openPage();

    expect(
      await screen.findByText(/Payment providers configured and ready for global access/i),
    ).toBeInTheDocument();
    // Missing payment_gateway displays PAYSTACK by default.
    expect(screen.getByText(/^paystack$/i)).toBeInTheDocument();

    const currencySelect = screen.getByLabelText(/Currency/i);
    expect(currencySelect).toHaveValue("CHF");
    expect(screen.getByRole("option", { name: /CHF \(Custom\)/i })).toBeInTheDocument();

    const btcpayOption = screen.getByRole("option", { name: /Bitcoin \(BTCPay\) - Coming Soon/i });
    expect(btcpayOption).toBeDisabled();

    const priceInput = screen.getByLabelText(/Price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "24.5");
    await user.selectOptions(currencySelect, "GBP");
    await user.selectOptions(screen.getByLabelText(/Payment Gateway/i), "flutterwave");
    await user.click(screen.getByLabelText("Paid users"));
    await user.click(screen.getByRole("button", { name: /Save changes/i }));

    await waitFor(() => expect(state.updates).toHaveLength(1));
    expect(state.updates[0].payload).toMatchObject({
      ai_access_mode: "paid",
      ai_paid_enabled: true,
      ai_paid_price: 24.5,
      ai_paid_currency: "GBP",
      payment_gateway: "flutterwave",
      payment_provider_configured: true,
    });
  });

  it("disables Save while a save is in flight and hides the saved banner after 3 seconds", async () => {
    state.pendingUpdate = () => {};
    openPage();

    const saveBtn = await screen.findByRole("button", { name: /Save changes/i });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(saveBtn);

    expect(screen.getByRole("button", { name: /Saving…/i })).toBeDisabled();
    const resolve = state.pendingUpdate!;
    state.pendingUpdate = null;
    await act(async () => {
      resolve({ error: null });
    });

    expect(screen.getByText("AI settings saved.")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByText("AI settings saved.")).not.toBeInTheDocument();
  });

  it("surfaces save errors and does not display a saved confirmation", async () => {
    const user = userEvent.setup();
    state.updateError = { message: "Database rejected update" };
    openPage();

    await user.click(await screen.findByRole("button", { name: /Save changes/i }));
    expect(await screen.findByText("Database rejected update")).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load settings")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Daily free AI uses/i)).toBeInTheDocument();
    expect(screen.queryByText("AI settings saved.")).not.toBeInTheDocument();
  });

  it("treats disabled access mode as savable even when no payment provider is connected", async () => {
    const user = userEvent.setup();
    state.row = baseRow({
      ai_access_mode: "paid",
      payment_provider_configured: false,
      payment_gateway: null,
    });
    openPage();

    expect(await screen.findByRole("button", { name: /Save changes/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /^Disabled/i }));
    const saveBtn = screen.getByRole("button", { name: /Save changes/i });
    expect(saveBtn).toBeEnabled();
    await user.click(saveBtn);

    await waitFor(() =>
      expect(state.updates[0]?.payload.ai_access_mode).toBe("disabled"),
    );
  });

  it("refuses out-of-range daily uses and negative paid prices before saving", async () => {
    const user = userEvent.setup();
    state.row = baseRow({
      ai_access_mode: "paid",
      payment_provider_configured: true,
      ai_daily_free_uses: 3,
      ai_paid_price: 10,
    });
    openPage();

    const freeUses = await screen.findByLabelText(/Daily free AI uses/i);
    fireEvent.change(freeUses, { target: { value: "101" } });
    await user.click(screen.getByRole("button", { name: /Save changes/i }));
    expect(
      await screen.findByText("Daily free AI uses must be a whole number between 0 and 100."),
    ).toBeInTheDocument();
    expect(state.updates).toHaveLength(0);

    fireEvent.change(freeUses, { target: { value: "5" } });
    const priceInput = screen.getByLabelText(/Price/i);
    fireEvent.change(priceInput, { target: { value: "-2" } });
    await user.click(screen.getByRole("button", { name: /Save changes/i }));
    expect(await screen.findByText("Paid price must be 0 or greater.")).toBeInTheDocument();
    expect(state.updates).toHaveLength(0);
  });

  it("handles dropped network connections on load and save without getting stuck", async () => {
    state.loadThrows = true;
    const { unmount } = openPage();
    expect(await screen.findByText("Couldn't load settings")).toBeInTheDocument();
    expect(screen.getByText("Network offline")).toBeInTheDocument();
    unmount();

    state.loadThrows = false;
    state.updateThrows = true;
    openPage();
    const saveBtn = await screen.findByRole("button", { name: /Save changes/i });
    fireEvent.click(saveBtn);
    expect(await screen.findByText("Save network drop")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save changes/i })).toBeEnabled();
    expect(screen.queryByText("Couldn't load settings")).not.toBeInTheDocument();
  });
});
