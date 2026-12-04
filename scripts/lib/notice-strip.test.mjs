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
