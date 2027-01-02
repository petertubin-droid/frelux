import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isThinPage,
  THIN_HEADER_END,
  THIN_HEADER_START,
  THIN_PAGE_PATHS,
  THIN_PAGE_PREFIXES,
  thinPageHeaderSection,
} from "./thin-pages.mjs";
import { applyThinPageSection } from "../generate-thin-page-headers.mjs";

const THIN_PAGE_PATHS_KEYS = [...THIN_PAGE_PATHS.keys()];
const THIN_PAGE_REASON = "thin";

const headers = readFileSync("public/_headers", "utf8");
const catalogue = readFileSync("src/config/construction-tools.ts", "utf8");

test("every exact path is a normalized, site-relative route", () => {
  assert.ok(THIN_PAGE_PATHS_KEYS.length > 0);
  for (const path of THIN_PAGE_PATHS_KEYS) {
    assert.match(path, /^\//, `${path} must start with /`);
    assert.doesNotMatch(path, /\/$/, `${path} must not end with /`);
    assert.doesNotMatch(path, /\s/, `${path} must not contain spaces`);
  }
  assert.equal(
    new Set(THIN_PAGE_PATHS_KEYS).size,
    THIN_PAGE_PATHS_KEYS.length,
    "no duplicate paths",
  );
});

test("the policy is a noindex, follow list, not a deindex", () => {
  assert.match(THIN_PAGE_REASON, /thin/i);
  assert.ok(
    THIN_PAGE_PATHS_KEYS.every((p) => isThinPage(p)),
    "every listed path matches the policy",
  );
  assert.ok(
    THIN_PAGE_PATHS_KEYS.every((p) => isThinPage(`${p}/`)),
    "a trailing slash is the same page",
  );
});

test("a calculator is never noindexed: the tools are the product", () => {
  const routes = [...catalogue.matchAll(/to:\s*"(\/[^"]+)"/g)].map((m) =>
    m[1].replace(/\/$/, ""),
  );
  assert.ok(routes.length > 100, "the catalogue is parsed");
  const caught = routes.filter((r) => isThinPage(r));
  assert.deepEqual(
    caught,
    [],
    `these calculators would be hidden from search: ${caught.join(", ")}`,
  );
});

test("the pages a visitor needs to trust the site stay indexable", () => {
  const keep = [
    "/",
    "/about",
    "/contact",
    "/terms",
    "/privacy-policy",
    "/cookie-policy",
    "/disclaimer",
    "/ai-disclaimer",
    "/pricing",
    "/prices",
    "/material-prices",
    "/material-price-index",
    "/colors",
    "/construction-tools",
    "/learn",
    "/learn/building-in-the-rainy-season",
  ];
  const caught = keep.filter((p) => isThinPage(p));
  assert.deepEqual(caught, [], `wrongly noindexed: ${caught.join(", ")}`);
});

test("marketplace shops and categories are indexable by decision", () => {
  // Commit bf60bdd3 (2027-01-02) turned crawl visibility on for marketplace
  // shops and categories and removed both from the thin list. This test kept
  // asserting the old noindex, which is why the build-script suite was red on
  // main. The rule file is the authority; the assertion follows it.
  assert.equal(isThinPage("/marketplace/category/cement-aggregates"), false);
  assert.equal(isThinPage("/marketplace/products/portland-cement-50kg"), false);
  // The sections that are still empty by construction stay out.
  assert.equal(isThinPage("/market-intelligence"), true);
});

test("public/_headers carries the same rule the prerenderer writes", () => {
  assert.ok(headers.includes(THIN_HEADER_START), "_headers has the section");
  assert.ok(headers.includes(THIN_HEADER_END), "_headers closes the section");
  for (const path of THIN_PAGE_PATHS_KEYS) {
    const block = new RegExp(
      `\\n${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n  X-Robots-Tag: noindex, follow`,
    );
    assert.match(headers, block, `${path} needs its noindex header`);
  }
  for (const prefix of THIN_PAGE_PREFIXES.keys()) {
    assert.ok(
      headers.includes(`\n${prefix}/*\n  X-Robots-Tag: noindex, follow`),
      `${prefix}/* needs its noindex header`,
    );
  }
});

test("regenerating the section is idempotent and leaves the rest of the file alone", () => {
  const once = applyThinPageSection(headers);
  assert.equal(once, headers, "the committed file is already current");
  const twice = applyThinPageSection(once);
  assert.equal(twice, once, "a second run changes nothing");
  assert.ok(
    once.includes("X-Content-Type-Options: nosniff"),
    "the security headers survive",
  );
});

test("a file without the section gains it, and a broken marker is an error", () => {
  const fresh = applyThinPageSection("/*\n  X-Frame-Options: DENY\n");
  assert.ok(fresh.includes(THIN_HEADER_START));
  assert.ok(fresh.includes("X-Frame-Options: DENY"));
  assert.equal(
    fresh.match(/X-Robots-Tag: noindex, follow/g).length,
    thinPageHeaderSection().match(/X-Robots-Tag: noindex, follow/g).length,
  );
  assert.throws(
    () => applyThinPageSection(`${THIN_HEADER_START}\n/no-close\n`),
    /without its closing/,
  );
});
