/**
 * The warranty certificate must be savable.
 *
 * The audit of 3 Dec 2026 found the certificate page could issue a certificate
 * but produced no file, so the record could not leave the screen. These tests
 * pin the printable document: every issued value appears, an unreplayable line
 * is labelled rather than shown as a number, and user text cannot inject markup.
 */

import { describe, expect, it } from "vitest";

import { warrantyCertificateHtml } from "./warranty-certificate-document";
import type { WarrantyResult } from "./warranty-dispute-engine";

function result(over: Partial<WarrantyResult> = {}): WarrantyResult {
  return {
    ok: true,
    certificate_ref: "FWC-2026-0001",
    estimate_snapshot: {},
    config_hash: "a1b2c3d4",
    warranty_months: 12,
    issued_at: "2026-11-26T10:00:00.000Z",
    expires_at: "2027-11-26T10:00:00.000Z",
    within_warranty: true,
    status: "active",
    replay_checks: [
      {
        item_id: "i1",
        item_name: "Cement (50 kg bag)",
        quantity: 200,
        unit_price: 13700,
        replayed_total: 2740000,
        stored_total: 2740000,
        matches: true,
      } as WarrantyResult["replay_checks"][number],
    ],
    dispute_flags: [],
    warnings: [],
    steps: [],
    ...over,
  };
}

describe("warrantyCertificateHtml", () => {
  it("prints the certificate reference, dates and warranty period", () => {
    const html = warrantyCertificateHtml({ result: result() });
    expect(html).toContain("FWC-2026-0001");
    expect(html).toContain("26 Nov 2026");
    expect(html).toContain("26 Nov 2027");
    expect(html).toContain("12 months");
    expect(html).toContain("a1b2c3d4");
  });

  it("reports how many lines replay exactly", () => {
    const html = warrantyCertificateHtml({ result: result() });
    expect(html).toContain("1 of 1 lines replay exactly");
    expect(html).toContain("Replays exactly");
  });

  it("labels an unreplayable line instead of printing a number", () => {
    const html = warrantyCertificateHtml({
      result: result({
        replay_checks: [
          {
            item_id: "i2",
            item_name: "Labour",
            quantity: 1,
            unit_price: 5000,
            replayed_total: Number.NaN,
            stored_total: Number.NaN,
            matches: false,
          } as WarrantyResult["replay_checks"][number],
        ],
      }),
    });
    expect(html).toContain("Not replayable");
    expect(html).toContain("Mismatch flagged");
    expect(html).toContain("0 of 1 lines replay exactly");
  });

  it("carries the dispute flags and the non-certification disclaimer", () => {
    const html = warrantyCertificateHtml({
      result: result({ status: "disputed", dispute_flags: ["Stored total differs"] }),
    });
    expect(html).toContain("Dispute flags");
    expect(html).toContain("Stored total differs");
    expect(html).toContain("not a building guarantee");
    expect(html).toContain('class="status disputed"');
  });

  it("escapes text so a project name cannot inject markup", () => {
    const html = warrantyCertificateHtml({
      result: result(),
      projectName: '<script>alert("x")</script>',
    });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
  });

  it("says so plainly when no lines were recorded", () => {
    const html = warrantyCertificateHtml({
      result: result({ replay_checks: [] }),
    });
    expect(html).toContain("No lines recorded on this certificate");
    expect(html).toContain("No lines were available to replay");
  });
});
