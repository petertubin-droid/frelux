import test from "node:test";
import assert from "node:assert/strict";
import {
  PRICE_NOTICE_WINDOW_HOURS,
  escapeHtml,
  noticeFromSettings,
  noticeStripHtml,
} from "./notice-strip.mjs";

const now = new Date("2026-12-04T10:00:00Z");
const hoursAgo = (h) => new Date(now.getTime() - h * 3600_000).toISOString();

test("a price announcement shows inside 48 hours and clears after", () => {
  assert.equal(PRICE_NOTICE_WINDOW_HOURS, 48);
  const fresh = noticeFromSettings(
    { price_notice_message: "Prices updated.", price_notice_at: hoursAgo(47) },
    now,
  );
  assert.equal(fresh.kind, "price");
  const stale = noticeFromSettings(
    { price_notice_message: "Prices updated.", price_notice_at: hoursAgo(49) },
    now,
  );
  assert.equal(stale, null);
});

test("an operator notice wins over a price line", () => {
  const notice = noticeFromSettings(
    {
      maintenance_banner_enabled: true,
      maintenance_banner_kind: "maintenance",
      maintenance_banner_message: "Down for an hour.",
      price_notice_message: "Prices updated.",
      price_notice_at: hoursAgo(1),
    },
    now,
  );
  assert.equal(notice.kind, "maintenance");
});

test("an expired operator notice falls back to the price line", () => {
  const notice = noticeFromSettings(
    {
      maintenance_banner_enabled: true,
      maintenance_banner_message: "Old news.",
      maintenance_banner_expires_at: hoursAgo(2),
      price_notice_message: "Prices updated.",
      price_notice_at: hoursAgo(1),
    },
    now,
  );
  assert.equal(notice.kind, "price");
});

test("the strip is static html and escapes its text", () => {
  const html = noticeStripHtml({ kind: "price", title: "", message: "Cement <b>up</b>." });
  assert.match(html, /frelux-prerender__notice/);
  assert.match(html, /Prices updated/);
  assert.match(html, /data-notice-kind="price"/);
  assert.match(html, /Cement &lt;b&gt;up&lt;\/b&gt;\./);
  assert.equal(noticeStripHtml(null), "");
  assert.equal(escapeHtml('a "b" & c'), "a &quot;b&quot; &amp; c");
});

test("the notice carries metadata a crawler can read", async () => {
  const { noticeHeadTags, noticeLabel, noticeSummary } = await import(
    "./notice-strip.mjs"
  );
  const notice = {
    kind: "price",
    title: "",
    message: "Cement up 4% in Lagos this week, blocks unchanged.",
    updatedAt: "2026-12-04T08:00:00.000Z",
    expiresAt: "2026-12-06T08:00:00.000Z",
  };
  const head = noticeHeadTags(notice);
  assert.equal(noticeLabel(notice), "Prices updated");
  assert.match(head, /<meta name="site-notice:kind" content="price">/);
  assert.match(head, /<meta name="site-notice:summary" content="Cement up 4%/);
  assert.match(head, /<meta name="site-notice:updated" content="2026-12-04T08:00:00.000Z">/);
  assert.match(head, /<meta name="site-notice:expires" content="2026-12-06T08:00:00.000Z">/);
  // SpecialAnnouncement was retired by Google; a promotional strip is not
  // one, so the head carries meta tags only (see noticeHeadTags).
  assert.doesNotMatch(head, /application\/ld\+json|SpecialAnnouncement/);
  assert.equal(noticeHeadTags(null), "");
});

test("a long bulletin is cut for the meta description, not in the body", async () => {
  const { noticeStripHtml, noticeHeadTags, noticeSummary } = await import(
    "./notice-strip.mjs"
  );
  const message = `${"Cement and sand moved again this week. ".repeat(40)}`;
  const notice = { kind: "info", title: "", message, updatedAt: null, expiresAt: null };
  const summary = noticeSummary(notice);
  assert.ok(summary.length <= 160, `summary was ${summary.length} characters`);
  assert.ok(summary.endsWith("…"));
  assert.match(noticeHeadTags(notice), /site-notice:summary/);
  // The full text still ships in the page, which is the part a reader sees.
  assert.ok(noticeStripHtml(notice).includes(message.trim().slice(0, 200)));
});

test("no invented dates: a notice without one states none", async () => {
  const { noticeHeadTags } = await import("./notice-strip.mjs");
  const head = noticeHeadTags({
    kind: "info",
    title: "",
    message: "Suppliers can list materials on the marketplace.",
    updatedAt: null,
    expiresAt: null,
  });
  assert.doesNotMatch(head, /datePosted/);
  assert.doesNotMatch(head, /site-notice:updated/);
  assert.doesNotMatch(head, /expires/);
});

test("the notice is visible but never quoted as the page's search snippet", async () => {
  const { noticeStripHtml } = await import("./notice-strip.mjs");
  const html = noticeStripHtml({
    kind: "christmas",
    title: "Season's greetings",
    message: "Merry Christmas from all of us at FRELUX.",
    updatedAt: "2026-12-20T08:00:00.000Z",
    expiresAt: null,
  });
  // Google honours data-nosnippet on span, div and section, not on aside,
  // so every text-bearing span carries it.
  const spans = html.match(/<span class="frelux-prerender__notice-[a-z]+"[^>]*>/g);
  assert.equal(spans.length, 2);
  for (const span of spans) assert.match(span, /\sdata-nosnippet(\s|>)/);
  assert.doesNotMatch(html, /<aside[^>]*data-nosnippet/);
  assert.match(html, /Merry Christmas from all of us at FRELUX\./);
});

// Live audit, 1 January 2027: the static pages still opened with "MERRY
// CHRISTMAS" because the build baked any enabled notice with no season check,
// unlike the live strip (isSeasonalNoticeInSeason in src/config/site-notices.ts).
const christmas = {
  maintenance_banner_enabled: true,
  maintenance_banner_kind: "christmas",
  maintenance_banner_message: "🎄 MERRY CHRISTMAS FROM ALL OF US AT FRELUX.",
  maintenance_banner_expires_at: null,
};

test("an undated Christmas greeting is baked only from 1 December to 6 January", () => {
  for (const d of ["2026-12-01T12:00:00", "2026-12-25T12:00:00", "2027-01-01T12:00:00", "2027-01-06T12:00:00"]) {
    assert.equal(noticeFromSettings(christmas, new Date(d))?.kind, "christmas", d);
  }
  for (const d of ["2027-01-07T12:00:00", "2027-02-14T12:00:00", "2026-11-30T12:00:00", "2026-07-01T12:00:00"]) {
    assert.equal(noticeFromSettings(christmas, new Date(d)), null, d);
  }
});

test("out of season the strip falls back to a fresh price line, not the greeting", () => {
  const at = new Date("2027-02-10T09:00:00");
  const n = noticeFromSettings(
    { ...christmas, price_notice_message: "Cement prices updated.", price_notice_at: new Date(at.getTime() - 3600_000).toISOString() },
    at,
  );
  assert.equal(n.kind, "price");
  assert.doesNotMatch(noticeStripHtml(n), /CHRISTMAS/);
});

test("an explicit end date still wins over the season, either way", () => {
  const dated = { ...christmas, maintenance_banner_expires_at: "2027-02-01T00:00:00Z" };
  assert.equal(noticeFromSettings(dated, new Date("2027-01-20T12:00:00Z"))?.kind, "christmas");
  const ended = { ...christmas, maintenance_banner_expires_at: "2026-12-20T00:00:00Z" };
  assert.equal(noticeFromSettings(ended, new Date("2026-12-24T12:00:00Z")), null);
});

test("other notices have no season", () => {
  const info = { ...christmas, maintenance_banner_kind: "maintenance", maintenance_banner_message: "Down Sunday 02:00." };
  assert.equal(noticeFromSettings(info, new Date("2027-07-01T12:00:00"))?.kind, "maintenance");
});

test("a greeting switched off is never baked, even on Christmas Day", () => {
  assert.equal(noticeFromSettings({ ...christmas, maintenance_banner_enabled: false }, new Date("2026-12-25T12:00:00")), null);
});
