import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import FeatureGate from "./FeatureGate";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";
import type {
  FeatureGate as Gate,
  FeatureGatePrice,
} from "@/lib/entitlements/feature-gates";

/**
 * The wall must be invisible until an admin switches a feature on, and a config
 * read that fails must leave the page open rather than closed.
 */

const state: {
  gates: Record<string, Gate>;
  prices: FeatureGatePrice[];
  unavailable: boolean;
  error: string | null;
  reject: boolean;
} = {
  gates: {},
  prices: [],
  unavailable: false,
  error: null,
  reject: false,
};

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: {
      marketCode: "NG",
      countryName: "Nigeria",
      currencyCode: "NGN",
      currencySymbol: "₦",
      measurementSystem: "metric",
    },
  }),
}));

vi.mock("@/lib/entitlements/feature-gate-api", () => ({
  fetchFeatureGates: async () => {
    if (state.reject) throw new Error("offline");
    return state;
  },
}));

const renderGate = () =>
  render(
    <MemoryRouter>
      <FeatureGate feature="plan_editor">
        <p>The drawing board</p>
      </FeatureGate>
    </MemoryRouter>,
  );

beforeEach(() => {
  resetEntitlement();
  state.gates = {};
  state.prices = [];
  state.unavailable = false;
  state.error = null;
  state.reject = false;
});

describe("FeatureGate", () => {
  it("renders the page when the gate is off", async () => {
    state.gates = {
      plan_editor: {
        feature_key: "plan_editor",
        enabled: false,
        pass_enabled: true,
        pass_days: 30,
        subscription_enabled: true,
      },
    };
    state.prices = [
      {
        feature_key: "plan_editor",
        market: "NG",
        currency: "NGN",
        pass_price: 25000,
        monthly_price: 10000,
        yearly_price: 100000,
      },
    ];
    renderGate();
    expect(screen.getByText("The drawing board")).toBeDefined();
    expect(screen.queryByTestId("feature-gate-plan_editor")).toBeNull();
  });

  it("renders the page when the configuration cannot be read", async () => {
    state.reject = true;
    renderGate();
    await waitFor(() =>
      expect(screen.getByText("The drawing board")).toBeDefined(),
    );
  });

  it("shows the wall, with the pass and the subscription, when enabled and unpurchased", async () => {
    state.gates = {
      plan_editor: {
        feature_key: "plan_editor",
        enabled: true,
        pass_enabled: true,
        pass_days: 14,
        subscription_enabled: true,
      },
    };
    state.prices = [
      {
        feature_key: "plan_editor",
        market: "NG",
        currency: "NGN",
        pass_price: 25000,
        monthly_price: 10000,
        yearly_price: 100000,
      },
    ];
    renderGate();
    await waitFor(() =>
      expect(screen.getByTestId("feature-gate-plan_editor")).toBeDefined(),
    );
    expect(screen.queryByText("The drawing board")).toBeNull();
    expect(screen.getByText(/One-time pass, 14 days/)).toBeDefined();
    expect(screen.getByText(/Monthly/)).toBeDefined();
    expect(screen.getByText(/Yearly/)).toBeDefined();
  });

  it("stays open when the gate is enabled but nothing is priced", async () => {
    state.gates = {
      plan_editor: {
        feature_key: "plan_editor",
        enabled: true,
        pass_enabled: true,
        pass_days: 30,
        subscription_enabled: true,
      },
    };
    // No price row for this market: nothing to sell, so nothing to block.
    state.prices = [];
    renderGate();
    await waitFor(() =>
      expect(screen.getByText("The drawing board")).toBeDefined(),
    );
  });

  it("admits a paid subscriber to a subscription feature", async () => {
    state.gates = {
      plan_editor: {
        feature_key: "plan_editor",
        enabled: true,
        pass_enabled: true,
        pass_days: 30,
        subscription_enabled: true,
      },
    };
    state.prices = [
      {
        feature_key: "plan_editor",
        market: "NG",
        currency: "NGN",
        pass_price: 25000,
        monthly_price: 10000,
        yearly_price: 100000,
      },
    ];
    publishEntitlement({ isPaid: true });
    renderGate();
    await waitFor(() =>
      expect(screen.getByText("The drawing board")).toBeDefined(),
    );
  });
});
