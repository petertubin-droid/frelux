import { describe, expect, it } from "vitest";

import {
  buildCementReport,
  cementReportCitation,
  cementReportCsv,
  cementReportHtml,
  cementReportMeta,
  editionLabel,
  formatCheckDate,
  readBagKg,
  reportCountryName,
  resolveReportBag,
} from "@/lib/price-report/cement-price-report";
import { BUNDLED_PRICE_BOOK } from "@/lib/international/bundled-price-books";
import * as generated from "../../../../scripts/lib/cement-price-report.mjs";

const report = buildCementReport();

describe("cement report rows", () => {
  it("prints only rows with a named, non-indicative source", () => {
    expect(report.rows.length).toBeGreaterThan(10);
    for (const r of report.rows) {
      expect(r.source.trim()).not.toBe("");
      expect(r.source).not.toMatch(/indicative|unverified|adjustable/i);
    }
  });

  it("lists every priced market it leaves out, with the reason", () => {
    const shown = new Set(report.rows.map((r) => r.market));
    for (const e of report.excluded) expect(shown.has(e.market)).toBe(false);
    expect(report.excluded.find((e) => e.market === "FR")?.reason).toBe("indicative or unverified");
  });

  it("divides the bag price by the bag mass, to the cent", () => {
    for (const r of report.rows) {
      const exact = r.price / r.bagKg;
      expect(Math.abs(r.pricePerKg - exact)).toBeLessThanOrEqual(0.005 + 1e-9);
      expect(r.pricePerKg).toBe(Math.round(exact * 100) / 100);
    }
  });

  it("prices each row exactly as the catalogue records it, in its own currency", () => {
    for (const r of report.rows) {
      const slug = Object.keys(BUNDLED_PRICE_BOOK).find(
        (k) => BUNDLED_PRICE_BOOK[k].name === r.product && BUNDLED_PRICE_BOOK[k].markets[r.market],
      );
      expect(slug, `${r.market} row in the catalogue`).toBeTruthy();
      const row = BUNDLED_PRICE_BOOK[slug!].markets[r.market];
      expect(r.price).toBe(row.p);
      expect(r.currency).toBe(row.c);
      expect(r.verifiedAt).toBe(row.v);
    }
  });

  it("uses the source note's bag when the product name is the generic one", () => {
    // Germany's row is the generic "50 kg, 25 kg or 94 lb" entry; Hornbach sells a 25 kg sack.
    const de = report.rows.find((r) => r.market === "DE");
    expect(de?.bagKg).toBe(25);
    expect(de?.bagBasis).toBe("source note");
    expect(de?.pricePerKg).toBe(0.24);
  });

  it("falls back to the market's standard bag and says so", () => {
    const ng = report.rows.find((r) => r.market === "NG");
    expect(ng?.bagKg).toBe(50);
    expect(ng?.bagBasis).toBe("market standard bag");
    expect(ng?.pricePerKg).toBe(250);
  });

  it("names the edition after the newest check, not today", () => {
    const dates = report.rows.map((r) => r.verifiedAt).sort();
    expect(report.newestCheck).toBe(dates[dates.length - 1]);
    expect(report.oldestCheck).toBe(dates[0]);
    expect(report.edition).toBe(report.newestCheck.slice(0, 7));
  });

  it("gives every row a country name, not a bare code", () => {
    for (const r of report.rows) expect(r.country).not.toBe(r.market);
  });
});

describe("cement report helpers", () => {
  it("reads one stated bag mass and refuses ambiguous ones", () => {
    expect(readBagKg("Irish Cement 25kg 10.49 EUR")).toBe(25);
    expect(readBagKg("Quikrete Portland Cement (40 kg)")).toBe(40);
    expect(readBagKg("the market's own bag: 50 kg, 25 kg or 94 lb")).toBeNull();
    expect(readBagKg("Suez ton 3850 EGP = 192.50/50kg")).toBe(50);
    expect(readBagKg("94 lb sack")).toBeNull();
    expect(readBagKg("")).toBeNull();
  });

  it("returns no bag for a market with no stated or configured size", () => {
    expect(resolveReportBag("ZZ", "Cement", "shop survey")).toBeNull();
  });

  it("formats dates and editions without a time zone shift", () => {
    expect(formatCheckDate("2026-10-05")).toBe("5 October 2026");
    expect(editionLabel("2026-12")).toBe("December 2026");
    expect(reportCountryName("DK", "DK")).toBe("Denmark");
    expect(reportCountryName("NG", "Nigeria")).toBe("Nigeria");
  });

  it("writes a CSV with one line per row and quotes commas", () => {
    const csv = cementReportCsv(report).trim().split("\n");
    expect(csv[0]).toBe("country,market,product,bag_kg,bag_kg_basis,price,currency,price_per_kg,checked_on,source");
    expect(csv).toHaveLength(report.rows.length + 1);
    const ca = csv.find((l) => l.startsWith("Canada,"));
    expect(ca).toContain('"Home Depot Canada, Quikrete');
  });

  it("cites the canonical page", () => {
    expect(cementReportCitation(report)).toBe(
      `FRELUX, "Cement price report, ${editionLabel(report.edition)}", https://freluxtools.com/cement-price-report/`,
    );
  });

  it("keeps the title and description inside a search result", () => {
    const meta = cementReportMeta(report);
    expect(meta.title.length).toBeLessThanOrEqual(62);
    expect(meta.description.length).toBeLessThanOrEqual(160);
  });
});

describe("generated prerender copy", () => {
  it("matches what the app builds; regenerate with scripts/generate-cement-report.mjs", () => {
    const meta = cementReportMeta(report);
    expect(generated.CEMENT_REPORT_EDITION).toBe(report.edition);
    expect(generated.CEMENT_REPORT_TITLE).toBe(meta.title);
    expect(generated.CEMENT_REPORT_DESCRIPTION).toBe(meta.description);
    expect(generated.CEMENT_REPORT_HTML).toBe(cementReportHtml(report));
  });

  it("carries every row and a real table for crawlers", () => {
    const html = generated.CEMENT_REPORT_HTML as string;
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html.match(/<tr><th scope="row">/g)).toHaveLength(report.rows.length);
    for (const r of report.rows) expect(html).toContain(`<th scope="row">${r.country.replace(/&/g, "&amp;")}</th>`);
  });
});
