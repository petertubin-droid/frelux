import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildGuideRows,
  guideCitation,
  guideUpdatedOn,
  renderGuideHtml,
  priceStatusLabel,
} from "./ng-material-prices.mjs";

const materials = [
  { id: "m-cement", slug: "cement-per-bag", name: "Cement" },
  { id: "m-block", slug: "block-per-piece", name: "Block (9-inch)" },
  { id: "m-dangote", slug: "ng-cement-dangote-3x-50kg", name: "Dangote 3X cement, 50 kg" },
  { id: "m-rod", slug: "rebar-12mm-per-length", name: "12mm Rebar" },
];
const p = (ref_id, price, effective_date, extra = {}) => ({
  ref_id, price, effective_date, currency: "NGN", market: "NG", is_active: true, price_type: "material", ...extra,
});

describe("Nigeria price guide rows", () => {
  it("takes the newest active NGN price from the book, in guide order", () => {
    const rows = buildGuideRows(materials, [
      p("m-cement", 12500, "2026-10-10"),
      p("m-cement", 13000, "2026-12-17", { price_source: "owner" }),
      p("m-block", 800, "2026-10-10"),
    ]);
    assert.deepEqual(rows.map((r) => [r.slug, r.price]), [
      ["cement-per-bag", 13000],
      ["block-per-piece", 800],
    ]);
    assert.equal(rows[0].name, "Cement (general)");
    assert.equal(rows[0].unit, "50 kg bag");
    assert.equal(rows[0].date, "2026-12-17");
    assert.equal(rows[1].name, "9-inch sandcrete block");
  });

  it("never shows another market's price, another currency or an inactive row", () => {
    const rows = buildGuideRows(materials, [
      p("m-cement", 9, "2027-01-01", { currency: "USD" }),
      p("m-cement", 14000, "2027-01-01", { market: "GH" }),
      p("m-cement", 15000, "2027-01-01", { is_active: false }),
      p("m-cement", 0, "2027-01-01"),
    ]);
    assert.deepEqual(rows, []);
  });

  it("leaves out materials with no price instead of estimating one", () => {
    const rows = buildGuideRows(materials, [p("m-rod", 10500, "2026-10-10")]);
    assert.deepEqual(rows.map((r) => r.slug), ["rebar-12mm-per-length"]);
  });

  it("uses the stored name for brand cements", () => {
    const rows = buildGuideRows(materials, [p("m-dangote", 13500, "2026-12-01")]);
    assert.equal(rows[0].name, "Dangote 3X cement, 50 kg");
  });

  it("labels how each figure was sourced", () => {
    assert.equal(priceStatusLabel({ verification_status: "verified" }), "Verified");
    assert.equal(priceStatusLabel({ origin: "reference" }), "Reference price");
    assert.equal(priceStatusLabel({ price_source: "owner" }), "Reported");
  });
});

describe("Nigeria price guide page copy", () => {
  const rows = buildGuideRows(materials, [p("m-cement", 13000, "2026-12-17"), p("m-block", 800, "2026-10-10")]);

  it("dates the citation from the newest price", () => {
    assert.equal(guideUpdatedOn(rows), "2026-12-17");
    assert.equal(guideCitation("https://freluxtools.com", "2026-12-17"),
      "FRELUX (December 2026). Building material prices in Nigeria. https://freluxtools.com/nigeria-building-material-prices",
    );
  });

  it("serves the prices to crawlers as plain HTML", () => {
    const html = renderGuideHtml({ rows, siteUrl: "https://freluxtools.com" });
    assert.ok(html.includes("<h1>Building material prices in Nigeria</h1>"));
    assert.ok(html.includes("₦13,000"));
    assert.ok(html.includes("<h2>Blocks</h2>"));
    assert.ok(!html.includes("<h2>Roofing and timber</h2>"));
  });

  it("escapes stored names", () => {
    const html = renderGuideHtml({
      rows: [{ ...rows[0], name: "<script>x</script>" }],
      siteUrl: "https://freluxtools.com",
    });
    assert.ok(!html.includes("<script>"));
  });
});
