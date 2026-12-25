/**
 * How a published site notice reaches a visitor: the banner, the bell, or
 * neither, depending on the admin's switches and the visitor's own
 * notification settings. Rows from a database without the automation
 * columns still show, as they did before.
 */
import { safeHref, type NotificationInput } from "@/lib/notifications/centre";

export interface PublishedNotice {
  id: string;
  notice_key?: string | null;
  title: string;
  body?: string | null;
  category?: string | null;
  href?: string | null;
  show_banner?: boolean | null;
  show_in_bell?: boolean | null;
  published_at: string;
  expires_at?: string;
}

/** The visitor's switches for price and feature notices. */
export interface NoticePreferences {
  price_update_notify: boolean;
  feature_release_notify: boolean;
}

export const ALL_NOTICES_ON: NoticePreferences = {
  price_update_notify: true,
  feature_release_notify: true,
};

/** Fired after an admin publishes, ends or deletes a notice in this browser. */
export const SITE_NOTICES_CHANGED_EVENT = "frelux:site-notices-changed";

export function announceSiteNoticesChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SITE_NOTICES_CHANGED_EVENT));
}

/** A preferences row as the switches, with anything missing left on. */
export function toNoticePreferences(row: unknown): NoticePreferences {
  if (!row || typeof row !== "object") return ALL_NOTICES_ON;
  const r = row as Record<string, unknown>;
  return {
    price_update_notify: r.price_update_notify !== false,
    feature_release_notify: r.feature_release_notify !== false,
  };
}

/** Whether the visitor's settings allow a notice of this category. */
export function allowedByPreferences(
  category: string | null | undefined,
  prefs: NoticePreferences,
): boolean {
  if (category === "price") return prefs.price_update_notify;
  if (category === "feature") return prefs.feature_release_notify;
  return true;
}

export function showsInBanner(
  notice: PublishedNotice,
  prefs: NoticePreferences = ALL_NOTICES_ON,
): boolean {
  return (
    notice.show_banner !== false &&
    allowedByPreferences(notice.category, prefs)
  );
}

/** A published notice as a line in the bell, or null when it should not be. */
export function noticeToBellItem(
  notice: PublishedNotice,
  prefs: NoticePreferences = ALL_NOTICES_ON,
): NotificationInput | null {
  if (!notice?.id || typeof notice.title !== "string" || !notice.title.trim())
    return null;
  if (notice.show_in_bell === false) return null;
  if (!allowedByPreferences(notice.category, prefs)) return null;
  const key = `release:${notice.notice_key || notice.id}`;
  return {
    id: key,
    key,
    category: "system",
    title: notice.title,
    body: notice.body ?? undefined,
    href: safeHref(notice.href ?? undefined),
    createdAt: notice.published_at,
    owner: null,
  };
}
