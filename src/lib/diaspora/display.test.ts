import { describe, it, expect } from "vitest";
import {
  ACTIVITY_LABELS,
  EXPENSE_CATEGORY_LABELS,
  fill,
  formatDay,
  formatMoment,
  labelFor,
} from "./display";
import { canFileEvidence, evidenceProblem, formatMoney } from "./permissions";

describe("diaspora display helpers", () => {
  it("reads a bare day as that calendar day in any time zone and locale", () => {
    expect(formatDay("2026-12-02", "en-GB")).toBe("2 Dec 2026");
    expect(formatDay("2026-12-02", "fr-FR")).toBe("2 déc. 2026");
    expect(formatDay("2026-12-02", "de-DE")).toBe("02.12.2026");
    expect(formatDay("not a date", "en-GB")).toBe("not a date");
    expect(formatDay(null, "en-GB")).toBe("");
  });

  it("formats a timestamp with its time", () => {
    expect(formatMoment("2026-12-02T09:30:00Z", "en-GB")).toMatch(/2 Dec 2026/);
    expect(formatMoment("", "en-GB")).toBe("");
  });

  it("labels stored keys and spaces unknown ones", () => {
    expect(labelFor(EXPENSE_CATEGORY_LABELS, "professional_fees")).toBe(
      "Professional fees",
    );
    expect(labelFor(ACTIVITY_LABELS, "evidence_uploaded")).toBe(
      "Evidence uploaded",
    );
    expect(labelFor(ACTIVITY_LABELS, "stage_reopened")).toBe("stage reopened");
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fill("{count} short of {total}", { count: 5 })).toBe(
      "5 short of {total}",
    );
  });

  it("formats money in the reader's locale, keeping naira style in English", () => {
    expect(formatMoney(25000000, "NGN")).toBe("₦25,000,000");
    expect(formatMoney(25000000, "NGN", "fr-FR").replace(/\s/g, " ")).toBe(
      "25 000 000 NGN",
    );
  });
});

describe("evidence rules", () => {
  const f = (type: string, size = 1000) => ({ type, size });
  it("accepts photos and videos as progress and receipts as PDF/JPEG/PNG", () => {
    expect(evidenceProblem("progress", f("image/heic"))).toBeNull();
    expect(evidenceProblem("progress", f("video/mp4"))).toBeNull();
    expect(evidenceProblem("receipt", f("application/pdf"))).toBeNull();
    expect(evidenceProblem("receipt", f("image/webp"))).toMatch(
      /Receipts must be/,
    );
    expect(evidenceProblem("inspection", f("application/pdf"))).toMatch(
      /must be a photo/,
    );
  });
  it("refuses empty files and files over 60 MB, but not exactly 60 MB", () => {
    expect(evidenceProblem("video", f("video/mp4", 0))).toBe(
      "That file is empty.",
    );
    expect(
      evidenceProblem("video", f("video/mp4", 60 * 1024 * 1024)),
    ).toBeNull();
    expect(
      evidenceProblem("video", f("video/mp4", 60 * 1024 * 1024 + 1)),
    ).toMatch(/60 MB/);
    expect(evidenceProblem("video", null)).toBeNull();
  });
  it("lets the owner and contractor file receipts and every role file photos", () => {
    expect(canFileEvidence("contractor", "receipt")).toBe(true);
    expect(canFileEvidence("site_manager", "receipt")).toBe(false);
    expect(canFileEvidence("inspector", "progress")).toBe(true);
    expect(canFileEvidence(null, "progress")).toBe(false);
  });
});
