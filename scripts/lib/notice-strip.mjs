/**
 * The notice strip as the build sees it.
 *
 * The live strip is client rendered, so a crawler and a visitor with JavaScript
 * off see nothing. This turns the site_settings row into the same line the app
 * shows, so the prerender can bake it into every page: an operator notice
 * first, then a price announcement inside its 48 hour window. It mirrors
 * selectNotice in src/config/site-notices.ts, in the same order, because the
 * build script cannot import the TypeScript module.
 */
export const PRICE_NOTICE_WINDOW_HOURS = 48;

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Mirrors isSeasonalNoticeInSeason: a Christmas greeting with no end date runs
 * 1 December to 6 January. Without this the build baked the greeting into
 * every static page whenever it was switched on, with no season check, so a
 * February build still opened each page with "MERRY CHRISTMAS".
 */
export function isSeasonalNoticeInSeason(kind, now = new Date()) {
  if (String(kind || "").trim().toLowerCase() !== "christmas") return true;
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
}

/** Which notice, if any, the settings row is showing right now. */
export function noticeFromSettings(row, now = new Date()) {
  if (!row) return null;
  const stamp = now.getTime();
  const message = String(row.maintenance_banner_message || "").trim();
  const expiresAt = row.maintenance_banner_expires_at
    ? new Date(row.maintenance_banner_expires_at).getTime()
    : null;
  const undated = expiresAt === null || Number.isNaN(expiresAt);
  if (
    row.maintenance_banner_enabled &&
    message &&
    (undated || expiresAt > stamp) &&
    (!undated || isSeasonalNoticeInSeason(row.maintenance_banner_kind, now))
  ) {
    return {
      kind: String(row.maintenance_banner_kind || "maintenance"),
      title: String(row.maintenance_banner_title || "").trim(),
      message,
      // Null unless the operator set one: an announcement without a date must
      // not be given an invented one.
      expiresAt:
        expiresAt === null || Number.isNaN(expiresAt)
          ? null
          : new Date(expiresAt).toISOString(),
      updatedAt: null,
    };
  }
  const priceMessage = String(row.price_notice_message || "").trim();
  const at = row.price_notice_at ? new Date(row.price_notice_at).getTime() : null;
  const fresh =
    at === null || Number.isNaN(at) || stamp - at < PRICE_NOTICE_WINDOW_HOURS * 3600_000;
  if (row.price_notice_enabled !== false && priceMessage && fresh) {
    const posted = at === null || Number.isNaN(at) ? null : new Date(at).toISOString();
    return {
      kind: "price",
      title: "",
      message: priceMessage,
      // A price bulletin is dated: the scan posted it, and it runs 48 hours.
      updatedAt: posted,
      expiresAt:
        at === null || Number.isNaN(at)
          ? null
          : new Date(at + PRICE_NOTICE_WINDOW_HOURS * 3600_000).toISOString(),
    };
  }
  return null;
}

/** The word the strip, the metadata and the structured data all use. */
export function noticeLabel(notice) {
  return notice?.kind === "price"
    ? "Prices updated"
    : notice?.kind === "maintenance"
      ? "Maintenance"
      : "Notice";
}

/**
 * The notice as one line a search result can quote.
 *
 * Collapsed to single spaces and cut on a word boundary: a 5,000 word bulletin
 * is a legitimate notice, but a meta description is not the place for it.
 */
export function noticeSummary(notice, limit = 160) {
  const text = String(notice?.title ? `${notice.title}: ${notice.message}` : notice?.message ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\-–—]+$/, "")}…`;
}

/**
 * <head> metadata and structured data for the strip.
 *
 * The strip itself is baked into the body of every prerendered page, so a
 * crawler reads the sentence. This adds the machine-readable half: a name, a
 * summary and, where the notice really has one, its date.
 *
 * No SpecialAnnouncement is emitted. Google retired that rich result, and a
 * promotional strip on a calculator page is not an announcement in the sense
 * the type means, so attaching it risked a misleading-markup judgement for no
 * eligibility gain. The visible strip and its meta tags remain.
 */
export function noticeHeadTags(
  notice,
  { siteUrl = "https://freluxtools.com" } = {},
) {
  if (!notice) return "";
  const label = noticeLabel(notice);
  const summary = noticeSummary(notice);
  const tags = [
    `<meta name="site-notice:kind" content="${escapeHtml(notice.kind)}">`,
    `<meta name="site-notice:label" content="${escapeHtml(label)}">`,
    `<meta name="site-notice:summary" content="${escapeHtml(summary)}">`,
  ];
  if (notice.updatedAt) {
    tags.push(
      `<meta name="site-notice:updated" content="${escapeHtml(notice.updatedAt)}">`,
    );
  }
  if (notice.expiresAt) {
    tags.push(
      `<meta name="site-notice:expires" content="${escapeHtml(notice.expiresAt)}">`,
    );
  }
  return tags.join("\n");
}

/**
 * The strip as static HTML, or an empty string when no notice is running.
 *
 * The notice is the first text on every page, so without a marker Google
 * quotes it as the page's snippet ("MERRY CHRISTMAS FROM ALL OF US…" under
 * the homepage). data-nosnippet keeps it out of results while visitors still
 * see it. Google honours the attribute on span, div and section, not on
 * aside, so it sits on the spans inside.
 */
export function noticeStripHtml(notice) {
  if (!notice) return "";
  const label = noticeLabel(notice);
  const title = notice.title ? `<strong>${escapeHtml(notice.title)}</strong> ` : "";
  const stamp = notice.updatedAt
    ? `<time class="frelux-prerender__notice-date" datetime="${escapeHtml(notice.updatedAt)}">${escapeHtml(
        notice.updatedAt.slice(0, 10),
      )}</time>`
    : "";
  return (
    `<aside class="frelux-prerender__notice" aria-label="Site notice" data-notice-kind="${escapeHtml(notice.kind)}" role="status">` +
    `<span class="frelux-prerender__notice-label" data-nosnippet>${label}</span>` +
    `<span class="frelux-prerender__notice-text" data-nosnippet>${title}${escapeHtml(notice.message)}</span>` +
    `${stamp}` +
    `</aside>`
  );
}
