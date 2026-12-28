/**
 * The site-wide notice strip: one banner, several voices.
 *
 * The strip started as a maintenance ticker, and maintenance is still its most
 * urgent voice, but the same surface carries a product update, an automatic
 * material price announcement, a plain information line, a festival greeting and
 * the Christmas message. What changes is the tone, the label and the icon, so a
 * visitor can tell at a glance whether something is broken, changed, cheaper, or
 * simply worth knowing.
 *
 * The colour is never decoration for its own sake: red means the site is
 * affected, green means we shipped something, blue means prices moved, plain
 * means information, and the festival tones are greetings the owner sends on
 * purpose. Nothing here invents a price or a date; the copy is what an
 * administrator published.
 */
import { isPriceNoticeFresh } from "@/lib/pricing/price-notice";

export type NoticeKind =
  "maintenance" | "update" | "price" | "info" | "holiday" | "christmas";

/** How much copy a notice may carry. Five thousand words is the cap the owner
 *  asked for: enough for a full price bulletin or a year-end letter, still a
 *  sentence on the strip because the strip scrolls and the rest opens on demand. */
export const NOTICE_WORD_LIMIT = 5000;

/** Storage guard: roughly 5000 words at six characters a word, which is what the
 *  database checks so a runaway paste cannot fill the settings row. */
export const NOTICE_CHAR_LIMIT = 30000;

export interface NoticeKindConfig {
  id: NoticeKind;
  /** Shown on the strip's label tab and on the admin swatch. */
  label: string;
  /** One line of guidance under the swatch in the admin panel. */
  blurb: string;
  /** Higher wins when two notices compete for the strip. */
  priority: number;
  /** Emoji drawn on the strip, for the festive kinds. */
  emoji?: string;
  /** Tailwind classes for the strip itself. */
  strip: string;
  /** Tailwind classes for the label tab at the left edge. */
  tab: string;
  /** Tailwind classes for the swatch in the admin panel. */
  swatch: string;
  /** What the strip calls this kind when it announces itself. */
  tabLabel: string;
}

export const NOTICE_KINDS: NoticeKindConfig[] = [
  {
    id: "maintenance",
    label: "Maintenance",
    blurb: "Red. The site or checkout is affected right now.",
    priority: 100,
    strip:
      "border-orange-800/40 bg-orange-700 text-white dark:border-orange-950/50 dark:bg-orange-600",
    tab: "border-white/15 bg-orange-800/45 text-orange-50 dark:bg-orange-950/30",
    swatch: "bg-orange-700 text-white ring-orange-900/30",
    tabLabel: "Maintenance",
  },
  {
    id: "update",
    label: "Update",
    blurb: "Green. Something new or fixed has shipped.",
    priority: 60,
    strip:
      "border-emerald-800/40 bg-emerald-700 text-white dark:border-emerald-950/50 dark:bg-emerald-600",
    tab: "border-white/15 bg-emerald-800/45 text-emerald-50 dark:bg-emerald-950/30",
    swatch: "bg-emerald-700 text-white ring-emerald-900/30",
    tabLabel: "What's new",
  },
  {
    id: "price",
    label: "Price alert",
    blurb: "Blue. Material prices moved and the index was refreshed.",
    priority: 50,
    strip:
      "border-blue-800/40 bg-blue-700 text-white dark:border-blue-950/50 dark:bg-blue-600",
    tab: "border-white/15 bg-blue-800/45 text-blue-50 dark:bg-blue-950/30",
    swatch: "bg-blue-700 text-white ring-blue-900/30",
    tabLabel: "Prices",
  },
  {
    id: "info",
    label: "Information",
    blurb: "Plain. A neutral line, no alarm and no colour.",
    priority: 10,
    strip: "border-border bg-muted text-foreground dark:border-white/10",
    tab: "border-border bg-background/60 text-foreground dark:border-white/10",
    swatch: "bg-muted text-foreground ring-border",
    tabLabel: "Notice",
  },
  {
    id: "holiday",
    label: "Holiday",
    blurb: "Festive. A greeting for a public holiday or a festival.",
    priority: 40,
    emoji: "🎉",
    strip:
      "border-amber-900/30 bg-gradient-to-r from-amber-500 via-fuchsia-600 to-indigo-600 text-white",
    tab: "border-white/20 bg-black/25 text-white",
    swatch:
      "bg-gradient-to-r from-amber-500 to-fuchsia-600 text-white ring-amber-900/20",
    tabLabel: "Season's greetings",
  },
  {
    id: "christmas",
    label: "Christmas",
    blurb: "Christmas. Green and red, with the tree and a little snow.",
    priority: 45,
    emoji: "🎄",
    strip:
      "notice-christmas border-red-900/40 bg-gradient-to-r from-emerald-800 via-red-700 to-emerald-800 text-white",
    tab: "border-white/25 bg-black/25 text-white",
    swatch:
      "bg-gradient-to-r from-emerald-700 via-red-600 to-emerald-700 text-white ring-emerald-900/30",
    tabLabel: "Merry Christmas",
  },
];

const BY_ID = new Map(NOTICE_KINDS.map((kind) => [kind.id, kind]));

/** True when a stored string is one of the kinds we render. */
export function isNoticeKind(value: unknown): value is NoticeKind {
  return typeof value === "string" && BY_ID.has(value as NoticeKind);
}

/** The config for a stored kind, defaulting to maintenance for older rows. */
export function noticeKindConfig(
  kind: string | null | undefined,
): NoticeKindConfig {
  return (kind && BY_ID.get(kind as NoticeKind)) || BY_ID.get("maintenance")!;
}

/** Words, counted the way a reader counts them. */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function isOverNoticeLimit(text: string): boolean {
  return countWords(text) > NOTICE_WORD_LIMIT;
}

export interface NoticePreset {
  id: string;
  label: string;
  /** The sentence published to the strip. */
  message: string;
  /** Optional headline, used by the festive kinds. */
  title?: string;
}

export interface NoticeToShow {
  kind: NoticeKind;
  title: string | null;
  message: string;
  /** True when the notice was written by a price scan, not by an operator. */
  automatic: boolean;
}

export interface StoredNotice {
  enabled: boolean;
  kind: string | null;
  title: string | null;
  message: string | null;
  /** ISO timestamp; a notice past this moment stops showing. */
  expiresAt?: string | null;
}

export interface StoredPriceNotice {
  enabled: boolean;
  message: string | null;
  /** When the scan published it. A price announcement lasts 48 hours. */
  at?: string | null;
}

/**
 * A Christmas greeting published without an end date stops on its own after
 * 6 January and does not return before 1 December. Search engines read the
 * strip, so a greeting left on in March would sit in every crawl of the site.
 * An explicit expiry date still wins, inside or outside the season.
 */
export function isSeasonalNoticeInSeason(
  kind: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (noticeKindConfig(kind).id !== "christmas") return true;
  const month = now.getMonth();
  const day = now.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

/**
 * Which notice the strip shows.
 *
 * An operator's own notice always wins while it is published and unexpired: a
 * scheduled maintenance warning must not be replaced by a price line, and a
 * Christmas greeting must survive a scan that runs on Christmas morning. When
 * nothing is published, a price scan's own announcement takes the strip, which
 * is how a refreshed material index reaches visitors without anyone retyping it.
 */
export function selectNotice(
  stored: StoredNotice,
  price: StoredPriceNotice,
  now: Date = new Date(),
): NoticeToShow | null {
  const message = (stored.message ?? "").trim();
  const expired =
    stored.expiresAt != null &&
    stored.expiresAt !== "" &&
    !Number.isNaN(new Date(stored.expiresAt).getTime()) &&
    new Date(stored.expiresAt).getTime() <= now.getTime();

  const outOfSeason =
    (stored.expiresAt == null || stored.expiresAt === "") &&
    !isSeasonalNoticeInSeason(stored.kind, now);

  if (stored.enabled && message && !expired && !outOfSeason) {
    return {
      kind: noticeKindConfig(stored.kind).id,
      title: (stored.title ?? "").trim() || null,
      message,
      automatic: false,
    };
  }

  // A price announcement is a dated bulletin, not a permanent fixture: it runs
  // for 48 hours from the moment the scan published it, then the strip clears
  // itself rather than advertising a price that has since moved again.
  const priceMessage = (price.message ?? "").trim();
  if (price.enabled && priceMessage && isPriceNoticeFresh(price.at, now)) {
    return {
      kind: "price",
      title: null,
      message: priceMessage,
      automatic: true,
    };
  }

  return null;
}
