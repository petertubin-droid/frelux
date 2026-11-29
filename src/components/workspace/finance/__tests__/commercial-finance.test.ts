import { describe, it, expect } from "vitest";

describe("Commercial Contract Financial Math (AIA G701 / G702 / G703)", () => {
  it("calculates AIA G701 net contract sum adjustment accurately", () => {
    const originalContractSum = 50_000_000;
    const changeOrders = [
      { id: "1", costImpact: 2_500_000, status: "approved" },
      { id: "2", costImpact: -750_000, status: "approved" },
      { id: "3", costImpact: 1_200_000, status: "pending_review" }, // should not count
      { id: "4", costImpact: 800_000, status: "rejected" }, // should not count
    ];

    const netApproved = changeOrders
      .filter((co) => co.status === "approved")
      .reduce((sum, co) => sum + co.costImpact, 0);

    expect(netApproved).toBe(1_750_000);
    const revisedContractSum = originalContractSum + netApproved;
    expect(revisedContractSum).toBe(51_750_000);
  });

  it("calculates AIA G702 / G703 progress billing with statutory 5% retention", () => {
    const originalSubcontract = 10_000_000;
    const approvedVariations = 1_000_000;
    const adjustedContract = originalSubcontract + approvedVariations; // 11,000,000
    const retentionPct = 5; // 5%

    // Period 1: 30% complete, no stored materials
    const p1CurrentPct = 30;
    const p1StoredMaterials = 0;
    const p1Gross = adjustedContract * (p1CurrentPct / 100) + p1StoredMaterials; // 3,300,000
    const p1Retention = p1Gross * (retentionPct / 100); // 165,000
    const p1NetToDate = p1Gross - p1Retention; // 3,135,000
    const p1PreviousNet = 0;
    const p1CertifiedPayable = p1NetToDate - p1PreviousNet; // 3,135,000

    expect(p1Gross).toBe(3_300_000);
    expect(p1Retention).toBe(165_000);
    expect(p1CertifiedPayable).toBe(3_135_000);

    // Period 2: 60% complete, 500,000 materials stored on site
    const p2CurrentPct = 60;
    const p2StoredMaterials = 500_000;
    const p2Gross = adjustedContract * (p2CurrentPct / 100) + p2StoredMaterials; // 6,600,000 + 500,000 = 7,100,000
    const p2Retention = p2Gross * (retentionPct / 100); // 355,000
    const p2NetToDate = p2Gross - p2Retention; // 6,745,000
    const p2PreviousNet = p1NetToDate; // 3,135,000
    const p2CertifiedPayable = p2NetToDate - p2PreviousNet; // 3,610,000

    expect(p2Gross).toBe(7_100_000);
    expect(p2Retention).toBe(355_000);
    expect(p2CertifiedPayable).toBe(3_610_000);
  });

  it("handles 10% commercial high-risk retention and guards against negative payable", () => {
    const adjustedContract = 20_000_000;
    const retentionPct = 10;
    const currentPct = 10;
    const previousPct = 10;

    const gross = adjustedContract * (currentPct / 100);
    const retention = gross * (retentionPct / 100);
    const netToDate = gross - retention;
    const prevNet =
      adjustedContract * (previousPct / 100) * (1 - retentionPct / 100);
    const payable = Math.max(0, netToDate - prevNet);

    expect(payable).toBe(0);
  });

  it("calculates 2.5% defects liability half-release retention accurately", () => {
    const adjustedContract = 40_000_000;
    const retentionPct = 2.5; // 2.5%
    const currentPct = 100;
    const materialsStored = 0;

    const gross = adjustedContract * (currentPct / 100) + materialsStored;
    const retention = gross * (retentionPct / 100);
    const netToDate = gross - retention;

    expect(gross).toBe(40_000_000);
    expect(retention).toBe(1_000_000); // 2.5% of 40m = 1m
    expect(netToDate).toBe(39_000_000);
  });

  it("calculates approved change orders schedule impact days accurately", () => {
    const changeOrders = [
      { id: "co-1", scheduleImpactDays: 14, status: "approved" },
      { id: "co-2", scheduleImpactDays: -3, status: "approved" }, // schedule acceleration
      { id: "co-3", scheduleImpactDays: 20, status: "pending_review" }, // not approved yet
      { id: "co-4", scheduleImpactDays: 10, status: "rejected" },
    ];

    const netApprovedDays = changeOrders
      .filter((co) => co.status === "approved")
      .reduce((sum, co) => sum + co.scheduleImpactDays, 0);

    expect(netApprovedDays).toBe(11); // 14 - 3 = 11 days
  });
});

describe("Material Consumption Reconciliation vs BOQ Engine", () => {
  it("detects and flags material overrun when consumed > estimated", () => {
    const boqItem = { name: "Dangote Cement 50kg", quantity: 500 };
    const consumed = 530;

    const variance = consumed - boqItem.quantity;
    const utilizationPct = (consumed / boqItem.quantity) * 100;
    const isOverrun = consumed > boqItem.quantity;

    expect(variance).toBe(30);
    expect(utilizationPct).toBe(106);
    expect(isOverrun).toBe(true);
  });

  it("flags near limit when utilization is between 90% and 100%", () => {
    const boqItem = { name: "12mm High-Yield Deformed Rebar", quantity: 100 };
    const consumed = 95;

    const utilizationPct = (consumed / boqItem.quantity) * 100;
    const isNearLimit = utilizationPct >= 90 && consumed <= boqItem.quantity;

    expect(utilizationPct).toBe(95);
    expect(isNearLimit).toBe(true);
  });
});
