import { describe, expect, it } from "vitest";

import {
  DEFAULT_FEATURE_GATES,
  GATED_FEATURES,
  STRUCTURAL_HEAVY_TOOLS,
  gateFor,
  gatedFeatureForRoute,
  gatedFeatureForTool,
  mergeGates,
  normaliseGate,
  priceForMarket,
  resolveFeatureAccess,
  type FeatureGate,
  type FeatureGatePrice,
} from "./feature-gates";

/**
 * The gates ship off, and switching one on must not be able to lock a visitor out
 * of something nobody can buy. These tests pin the whole ladder: off, on with
 * nothing to sell, on and priced with no purchase, a live pass, an expired pass,
 * a subscription, and an admin.
 */

const NOW = new Date("2026-12-08T12:00:00.000Z");

const gate = (over: Partial<FeatureGate> = {}): FeatureGate => ({
  feature_key: "plan_editor",
  enabled: true,
  pass_enabled: true,
  pass_days: 30,
  subscription_enabled: true,
  ...over,
});

const price = (over: Partial<FeatureGatePrice> = {}): FeatureGatePrice => ({
  feature_key: "plan_editor",
  market: "NG",
  currency: "NGN",
  pass_price: 25_000,
  monthly_price: 10_000,
  yearly_price: 100_000,
  ...over,
});

describe("nothing is paid for until an admin says so", () => {
  it("ships every feature switched off", () => {
    for (const feature of GATED_FEATURES) {
      expect(DEFAULT_FEATURE_GATES[feature.key].enabled).toBe(false);
    }
  });

  it("lets a disabled gate through, whatever the viewer has", () => {
    const access = resolveFeatureAccess({
      gate: gate({ enabled: false }),
      purchases: [],
      now: NOW,
    });
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("free");
  });

  it("lets an enabled gate through when there is nothing to sell", () => {
    // A page nobody can buy is an outage, not a paywall.
    const access = resolveFeatureAccess({
      gate: gate({ pass_enabled: false, subscription_enabled: false }),
      purchases: [],
      now: NOW,
    });
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("free");
    expect(access.offers).toEqual([]);
  });

  it("treats a missing row as free", () => {
    const merged = mergeGates([]);
    expect(gateFor("plan_presets", merged).enabled).toBe(false);
  });
});

describe("an enabled, priced gate asks for money", () => {
  it("denies with the ways of paying it offers", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [],
      now: NOW,
    });
    expect(access.allowed).toBe(false);
    expect(access.reason).toBe("pass_required");
    expect(access.offers).toEqual(["pass", "monthly", "yearly"]);
  });

  it("says a subscription is required when no pass is sold", () => {
    const access = resolveFeatureAccess({
      gate: gate({ pass_enabled: false }),
      purchases: [],
      now: NOW,
    });
    expect(access.reason).toBe("subscription_required");
    expect(access.offers).toEqual(["monthly", "yearly"]);
  });
});

describe("a live purchase is access, an expired one is not", () => {
  it("admits a pass that has not run out, with the days left", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [
        {
          feature_key: "plan_editor",
          kind: "pass",
          expires_at: "2026-12-20T12:00:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("pass");
    expect(access.daysRemaining).toBe(12);
  });

  it("refuses a pass that ran out yesterday", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [
        {
          feature_key: "plan_editor",
          kind: "pass",
          expires_at: "2026-12-07T12:00:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(access.allowed).toBe(false);
  });

  it("admits a monthly subscription and reports it as one", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [
        {
          feature_key: "plan_editor",
          kind: "monthly",
          expires_at: "2027-01-08T12:00:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("subscription");
  });

  it("ignores a purchase for a different feature", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [
        {
          feature_key: "plan_presets",
          kind: "pass",
          expires_at: "2027-01-08T12:00:00.000Z",
        },
      ],
      now: NOW,
    });
    expect(access.allowed).toBe(false);
  });

  it("ignores a purchase with no end recorded", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [
        { feature_key: "plan_editor", kind: "pass", expires_at: null },
      ],
      now: NOW,
    });
    expect(access.allowed).toBe(false);
  });

  it("lets an admin through", () => {
    const access = resolveFeatureAccess({
      gate: gate(),
      purchases: [],
      isAdmin: true,
      now: NOW,
    });
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("admin");
  });
});

describe("prices belong to one market", () => {
  it("finds the price for exactly that market", () => {
    const found = priceForMarket(
      [price(), price({ market: "GB", currency: "GBP" })],
      "plan_editor",
      "gb",
    );
    expect(found?.currency).toBe("GBP");
  });

  it("returns nothing rather than another market's money", () => {
    expect(priceForMarket([price()], "plan_editor", "US")).toBeNull();
    expect(priceForMarket([price()], "plan_editor", "")).toBeNull();
  });
});

describe("gates map to the surfaces they cover", () => {
  it("gates the heavy structural calculators by slug", () => {
    for (const slug of STRUCTURAL_HEAVY_TOOLS) {
      expect(gatedFeatureForTool(slug)).toBe("structural_heavy");
    }
    // A paint calculator is not structural work.
    expect(gatedFeatureForTool("paint")).toBeNull();
  });

  it("gates the studio and the presets by route", () => {
    expect(gatedFeatureForRoute("/plan-studio")).toBe("plan_editor");
    expect(gatedFeatureForRoute("/plan-studio/")).toBe("plan_editor");
    expect(gatedFeatureForRoute("/plans")).toBe("plan_presets");
    expect(gatedFeatureForRoute("/")).toBeNull();
  });
});

describe("stored rows cannot invent a feature", () => {
  it("ignores a row for a feature that does not exist", () => {
    const merged = mergeGates([
      { feature_key: "made_up_feature", enabled: true },
    ]);
    expect(Object.keys(merged).sort()).toEqual(
      Object.keys(DEFAULT_FEATURE_GATES).sort(),
    );
  });

  it("clamps a pass length that cannot be right", () => {
    expect(
      normaliseGate({ feature_key: "plan_editor", pass_days: 0 })?.pass_days,
    ).toBe(30);
    expect(
      normaliseGate({ feature_key: "plan_editor", pass_days: -5 })?.pass_days,
    ).toBe(30);
    expect(
      normaliseGate({ feature_key: "plan_editor", pass_days: 90 })?.pass_days,
    ).toBe(90);
  });
});
