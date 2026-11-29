import { describe, it, expect, beforeEach } from "vitest";
import {
  getUserWatchlist,
  toggleWatchlistItem,
  isMaterialInWatchlist,
  savePriceAlert,
  getUserPriceAlerts,
  evaluatePriceAlert,
  evaluateAllPriceAlerts,
  exportPriceTrackerCsv,
  type PriceAlertRule,
} from "../price-alerts";

describe("Material Price Alerts & Watchlist Engine", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("handles watchlist item toggling and persistence", () => {
    expect(getUserWatchlist()).toEqual([]);
    expect(isMaterialInWatchlist("mat-1")).toBe(false);

    toggleWatchlistItem("mat-1");
    expect(getUserWatchlist()).toEqual(["mat-1"]);
    expect(isMaterialInWatchlist("mat-1")).toBe(true);

    toggleWatchlistItem("mat-2");
    expect(getUserWatchlist()).toEqual(["mat-1", "mat-2"]);

    // Untoggle mat-1
    toggleWatchlistItem("mat-1");
    expect(getUserWatchlist()).toEqual(["mat-2"]);
    expect(isMaterialInWatchlist("mat-1")).toBe(false);
  });

  it("evaluates price drop below target condition accurately", () => {
    const rule: PriceAlertRule = {
      id: "alert-1",
      materialId: "mat-cement",
      materialName: "Dangote 50kg Cement",
      marketCode: "NG",
      condition: "below",
      targetPrice: 8500,
      baselinePrice: 9500,
      createdAt: new Date().toISOString(),
      notificationType: "in_app",
      isTriggered: false,
    };

    // Above target: not triggered
    const check1 = evaluatePriceAlert(rule, 9000);
    expect(check1.isTriggered).toBe(false);

    // At or below target: triggered
    const check2 = evaluatePriceAlert(rule, 8400);
    expect(check2.isTriggered).toBe(true);
    expect(check2.message).toContain("dropped to 8,400");
    expect(check2.message).toContain("-11.6%");
  });

  it("evaluates price rise above target condition accurately", () => {
    const rule: PriceAlertRule = {
      id: "alert-2",
      materialId: "mat-rebar",
      materialName: "16mm Rebar (per ton)",
      marketCode: "US",
      condition: "above",
      targetPrice: 1200,
      baselinePrice: 1000,
      createdAt: new Date().toISOString(),
      notificationType: "in_app",
      isTriggered: false,
    };

    const check1 = evaluatePriceAlert(rule, 1150);
    expect(check1.isTriggered).toBe(false);

    const check2 = evaluatePriceAlert(rule, 1250);
    expect(check2.isTriggered).toBe(true);
    expect(check2.message).toContain("rose to 1,250");
    expect(check2.message).toContain("+25.0%");
  });

  it("evaluates percent change threshold (volatility guard)", () => {
    const rule: PriceAlertRule = {
      id: "alert-3",
      materialId: "mat-paint",
      materialName: "Dulux Emulsion 20L",
      marketCode: "GB",
      condition: "percent_change",
      targetPercent: 8, // 8% threshold
      baselinePrice: 100,
      createdAt: new Date().toISOString(),
      notificationType: "in_app",
      isTriggered: false,
    };

    // 5% change: below threshold
    expect(evaluatePriceAlert(rule, 105).isTriggered).toBe(false);

    // 10% increase: triggers
    const checkHigh = evaluatePriceAlert(rule, 110);
    expect(checkHigh.isTriggered).toBe(true);
    expect(checkHigh.message).toContain("increased by 10.0%");

    // 9% drop: triggers
    const checkLow = evaluatePriceAlert(rule, 91);
    expect(checkLow.isTriggered).toBe(true);
    expect(checkLow.message).toContain("decreased by 9.0%");
  });

  it("evaluates batch of alerts against active materials list", () => {
    savePriceAlert({
      materialId: "mat-1",
      materialName: "Cement",
      marketCode: "NG",
      condition: "below",
      targetPrice: 8500,
      baselinePrice: 9000,
      notificationType: "in_app",
    });

    savePriceAlert({
      materialId: "mat-2",
      materialName: "Sand",
      marketCode: "NG",
      condition: "above",
      targetPrice: 70000,
      baselinePrice: 65000,
      notificationType: "in_app",
    });

    const materials = [
      { id: "mat-1", current_price: 8200 },
      { id: "mat-2", current_price: 66000 },
    ];

    const alerts = getUserPriceAlerts();
    const result = evaluateAllPriceAlerts(alerts, materials);

    expect(result.newlyTriggered.length).toBe(1);
    expect(result.newlyTriggered[0].materialId).toBe("mat-1");
    expect(result.newlyTriggered[0].isTriggered).toBe(true);
  });

  it("exports formatted CSV with currency and change statistics", () => {
    const materials = [
      {
        name: "Portland Cement Type I",
        brand: "Lafarge",
        category: "masonry",
        unit: "bag",
        current_price: 15.5,
        previous_price: 14.0,
        price_updated_at: "2026-11-20T10:00:00Z",
        price_source: "Home Depot Survey",
      },
      {
        name: "#4 Rebar 20ft",
        brand: "Nucor",
        category: "reinforcement",
        unit: "piece",
        current_price: 12.0,
        previous_price: 12.0,
        price_updated_at: "2026-11-20T10:00:00Z",
        price_source: "Supplier Quote",
      },
    ];

    const csv = exportPriceTrackerCsv(materials, "USD");
    expect(csv).toContain("Current Price (USD)");
    expect(csv).toContain('"Portland Cement Type I"');
    expect(csv).toContain("15.50");
    expect(csv).toContain('"10.7%"');
    expect(csv).toContain('"#4 Rebar 20ft"');
    expect(csv).toContain('"0.0%"');
  });
});
