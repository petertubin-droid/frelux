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

/** Which notice, if any, the settings row is showing right now. */
export function noticeFromSettings(row, now = new Date()) {
  if (!row) return null;
  const stamp = now.getTime();
  const message = String(row.maintenance_banner_message || "").trim();
  const expiresAt = row.maintenance_banner_expires_at
    ? new Date(row.maintenance_banner_expires_at).getTime()
    : null;
  if (
    row.maintenance_banner_enabled &&
    message &&
    (expiresAt === null || Number.isNaN(expiresAt) || expiresAt > stamp)
  ) {
    return {
      kind: String(row.maintenance_banner_kind || "maintenance"),
      title: String(row.maintenance_banner_title || "").trim(),
      message,
    };
  }
  const priceMessage = String(row.price_notice_message || "").trim();
  const at = row.price_notice_at ? new Date(row.price_notice_at).getTime() : null;
  const fresh =
    at === null || Number.isNaN(at) || stamp - at < PRICE_NOTICE_WINDOW_HOURS * 3600_000;
  if (row.price_notice_enabled !== false && priceMessage && fresh) {
    return { kind: "price", title: "", message: priceMessage };
  }
  return null;
}

/** The strip as static HTML, or an empty string when no notice is running. */
export function noticeStripHtml(notice) {
  if (!notice) return "";
  const label =
    notice.kind === "price"
      ? "Prices updated"
      : notice.kind === "maintenance"
        ? "Maintenance"
        : "Notice";
  const title = notice.title ? `<strong>${escapeHtml(notice.title)}</strong> ` : "";
  return (
    `<div class="frelux-prerender__notice" data-notice-kind="${escapeHtml(notice.kind)}" role="status">` +
    `<span class="frelux-prerender__notice-label">${label}</span>` +
    `<span class="frelux-prerender__notice-text">${title}${escapeHtml(notice.message)}</span>` +
    `</div>`
  );
}
