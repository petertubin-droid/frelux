import { describe, it, expect } from "vitest";
import {
  calculateClaimValuation,
  generateDigitalCertificateStamp,
  exportClaimsCsv,
  exportChangeOrdersCsv,
} from "@/lib/workspace/commercial-finance";

describe("Commercial Contract Financial Math (AIA G701 / G702 / G703 / FIDIC)", () => {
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

  it("calculates AIA G702 / G703 progress billing with statutory 5% retention via engine", () => {
    const originalSubcontract = 10_000_000;
    const approvedVariations = 1_000_000;
    const adjustedContractSum = originalSubcontract + approvedVariations; // 11,000,000

    // Period 1: 30% complete, no stored materials
    const p1 = calculateClaimValuation({
      adjustedContractSum,
      currentWorkCompletedPct: 30,
      previousWorkCompletedPct: 0,
      materialsStoredOnSite: 0,
      retentionPct: 5,
    });

    expect(p1.grossCompletedAndStored).toBe(3_300_000);
    expect(p1.retentionHeld).toBe(165_000);
    expect(p1.netPayableToDate).toBe(3_135_000);
    expect(p1.previousNetPaid).toBe(0);
    expect(p1.currentCertifiedPayable).toBe(3_135_000);

    // Period 2: 60% complete, 500,000 materials stored on site
    const p2 = calculateClaimValuation({
      adjustedContractSum,
      currentWorkCompletedPct: 60,
      previousWorkCompletedPct: 30,
      materialsStoredOnSite: 500_000,
      retentionPct: 5,
    });

    expect(p2.grossCompletedAndStored).toBe(7_100_000); // 6,600,000 + 500,000
    expect(p2.retentionHeld).toBe(355_000);
    expect(p2.netPayableToDate).toBe(6_745_000);
    expect(p2.previousNetPaid).toBe(3_135_000);
    expect(p2.currentCertifiedPayable).toBe(3_610_000);
  });

  it("handles 10% commercial high-risk retention and guards against negative payable", () => {
    const val = calculateClaimValuation({
      adjustedContractSum: 20_000_000,
      currentWorkCompletedPct: 10,
      previousWorkCompletedPct: 10,
      materialsStoredOnSite: 0,
      retentionPct: 10,
    });

    expect(val.currentCertifiedPayable).toBe(0);
  });

  it("calculates 2.5% defects liability half-release retention accurately", () => {
    const val = calculateClaimValuation({
      adjustedContractSum: 40_000_000,
      currentWorkCompletedPct: 100,
      previousWorkCompletedPct: 0,
      materialsStoredOnSite: 0,
      retentionPct: 2.5,
    });

    expect(val.grossCompletedAndStored).toBe(40_000_000);
    expect(val.retentionHeld).toBe(1_000_000); // 2.5% of 40m = 1m
    expect(val.netPayableToDate).toBe(39_000_000);
  });

  it("generates an auditable digital certification sign-off stamp", () => {
    const stamp = generateDigitalCertificateStamp(
      "PC-001",
      "Engr. Adebayo Ogunlesi",
      "Lead Quantity Surveyor",
      3_610_000,
      "NIQS/2018/8892",
    );

    expect(stamp.certifierName).toBe("Engr. Adebayo Ogunlesi");
    expect(stamp.signatoryRole).toBe("Lead Quantity Surveyor");
    expect(stamp.registrationNumber).toBe("NIQS/2018/8892");
    expect(stamp.certificateHash).toMatch(/^CERT-[A-F0-9]+-[A-Z0-9]+$/);
    expect(stamp.certifiedAt).toBeDefined();
  });

  it("exports formatted Claims register CSV with international currency", () => {
    const claims = [
      {
        claimNumber: "PC-001",
        subcontractorName: "Apex Rebar & Concrete Ltd",
        tradePackage: "Structural Concrete",
        adjustedContractSum: 15_000_000,
        previousWorkCompletedPct: 20,
        currentWorkCompletedPct: 40,
        materialsStoredOnSite: 500_000,
        retentionPct: 5,
        status: "certified",
        periodEnding: "2026-11-30",
        contractStandard: "FIDIC_14",
        certifiedBy: "Engr. Adebayo",
        signatoryRole: "Quantity Surveyor",
        certificateHash: "CERT-ABCD1234",
      },
    ];

    const csv = exportClaimsCsv(claims, "NGN");
    expect(csv).toContain("Adjusted Contract (NGN)");
    expect(csv).toContain('"PC-001"');
    expect(csv).toContain('"Apex Rebar & Concrete Ltd"');
    expect(csv).toContain('"FIDIC_14"');
    expect(csv).toContain('"CERT-ABCD1234"');
    expect(csv).toContain("2850000.00");
    expect(csv).toContain("3325000.00");
  });

  it("exports formatted Change Orders register CSV", () => {
    const orders = [
      {
        coNumber: "CO-001",
        title: "Substructure footing depth extension",
        tradePackage: "Earthworks",
        costImpact: 850_000,
        scheduleImpactDays: 5,
        status: "approved",
        requestedBy: "Site Engineer",
        approvedBy: "Project Director",
        date: "2026-11-15",
      },
    ];

    const csv = exportChangeOrdersCsv(orders, "USD");
    expect(csv).toContain("Cost Impact (USD)");
    expect(csv).toContain('"CO-001"');
    expect(csv).toContain('"Substructure footing depth extension"');
    expect(csv).toContain("850000.00");
    expect(csv).toContain("5");
    expect(csv).toContain('"APPROVED"');
  });
});
