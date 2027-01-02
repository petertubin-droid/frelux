/**
 * FRELUX Discussions: the rules that do not need a database.
 *
 * Everything here is pure so it can be tested without a browser or a session:
 * the URL a thread lives at, whether a thread belongs in Google, what a safe
 * link looks like, and what the composer should say about a weak title.
 */
import type {
  DiscussionBoard,
  DiscussionLocation,
  DiscussionThread,
} from "@/types/discussions";

export const THREAD_TITLE_MIN = 8;
export const THREAD_TITLE_MAX = 160;
export const THREAD_BODY_MIN = 20;
export const THREAD_BODY_MAX = 20000;
export const REPLY_BODY_MIN = 2;
export const REPLY_BODY_MAX = 10000;

/**
 * A slug that keeps the words a person searched for.
 *
 * "How much is a trip of sharp sand in Owerri right now?" becomes
 * `how-much-is-a-trip-of-sharp-sand-in-owerri-right-now`, because the slug is
 * part of the URL Google shows and a reader can read it.
 */
export function slugifyTitle(title: string, maxLength = 80): string {
  const base = String(title ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (base.length <= maxLength) return base || "thread";
  const cut = base.slice(0, maxLength);
  const lastDash = cut.lastIndexOf("-");
  return (
    (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/, "") ||
    "thread"
  );
}

export function countryPath(countrySlug: string): string {
  return `/discussions/${countrySlug}`;
}

export function boardPath(countrySlug: string, boardSlug: string): string {
  return `/discussions/${countrySlug}/${boardSlug}`;
}

export function threadPath(
  countrySlug: string,
  boardSlug: string,
  threadSlug: string,
): string {
  return `/discussions/${countrySlug}/${boardSlug}/${threadSlug}`;
}

/**
 * The indexability rule, mirrored from the database trigger.
 *
 * The database is the authority: `indexable` is written there and the sitemap
 * reads it. This mirror exists so the page can set a robots meta that agrees
 * with the sitemap instead of claiming index on a thread the sitemap omits.
 */
export function threadIsIndexable(
  thread: Pick<DiscussionThread, "reply_count" | "is_deleted" | "is_locked">,
): boolean {
  if (!thread) return false;
  return !thread.is_deleted && !thread.is_locked && thread.reply_count >= 1;
}

/** Robots meta for a thread page, from the same rule the sitemap uses. */
export function threadRobotsMeta(
  thread: Pick<DiscussionThread, "reply_count" | "is_deleted" | "is_locked">,
): string {
  return threadIsIndexable(thread) ? "index, follow" : "noindex, follow";
}

export interface BodyLink {
  text: string;
  href: string;
  external: boolean;
}

const SAFE_PROTOCOLS = ["http:", "https:", "mailto:"];
const LINK_PATTERN = /\b((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

/**
 * Whether a URL may become a clickable link.
 *
 * `javascript:` and `data:` are refused outright, not sanitised into something
 * else: a discussion body is user text and a link in it is untrusted.
 */
export function isSafeExternalUrl(raw: string): boolean {
  const value = String(raw ?? "").trim();
  if (!value) return false;
  const candidate = /^www\./i.test(value) ? `https://${value}` : value;
  try {
    const url = new URL(candidate);
    return SAFE_PROTOCOLS.includes(url.protocol.toLowerCase());
  } catch {
    return false;
  }
}

/** Every external link in a body, normalised to https where a scheme is missing. */
export function extractLinks(body: string): BodyLink[] {
  const links: BodyLink[] = [];
  for (const match of String(body ?? "").matchAll(LINK_PATTERN)) {
    const text = match[1];
    const href = /^www\./i.test(text) ? `https://${text}` : text;
    if (!isSafeExternalUrl(href)) continue;
    links.push({ text, href, external: true });
  }
  return links;
}

/**
 * The attributes every user-posted link carries.
 *
 * `nofollow` because FRELUX does not vouch for a member's link, `ugc` because
 * that is what it is, and `noopener noreferrer` so the destination cannot touch
 * the page that sent it.
 */
export const USER_LINK_REL = "nofollow ugc noopener noreferrer";

export function discussionExcerpt(body: string, maxLength = 180): string {
  const flat = String(body ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (flat.length <= maxLength) return flat;
  const cut = flat.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:]$/, "")}…`;
}

export function validateThreadInput(input: {
  title: string;
  body: string;
}): string[] {
  const errors: string[] = [];
  const title = String(input.title ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (title.length < THREAD_TITLE_MIN)
    errors.push(
      `Give the thread a title of at least ${THREAD_TITLE_MIN} characters.`,
    );
  if (title.length > THREAD_TITLE_MAX)
    errors.push(`Keep the title under ${THREAD_TITLE_MAX} characters.`);
  if (body.length < THREAD_BODY_MIN)
    errors.push(
      `Write at least ${THREAD_BODY_MIN} characters so people can answer.`,
    );
  if (body.length > THREAD_BODY_MAX)
    errors.push(`Keep the post under ${THREAD_BODY_MAX} characters.`);
  return errors;
}

export function validateReplyInput(input: { body: string }): string[] {
  const body = String(input.body ?? "").trim();
  const errors: string[] = [];
  if (body.length < REPLY_BODY_MIN)
    errors.push("Write something before posting.");
  if (body.length > REPLY_BODY_MAX)
    errors.push(`Keep the reply under ${REPLY_BODY_MAX} characters.`);
  return errors;
}

const PRICE_WORDS =
  /\b(price|cost|how much|naira|₦|per bag|per trip|per tonne)\b/i;
const PLACE_HINTS = /\b(in|at|for)\s+[A-Z][a-z]+/;

/**
 * Hints for the composer, never blocks.
 *
 * Phase 3 asks for titles that mirror how people search. That is a nudge, not a
 * gate: a member writing "Roof leak after two years" is asking a real question,
 * and refusing it would cost more than a weak title does.
 */
export function titleQualityHints(title: string): string[] {
  const value = String(title ?? "").trim();
  const hints: string[] = [];
  if (!value) return hints;
  if (value.split(/\s+/).length < 4)
    hints.push("A full question reads better and is what people search for.");
  if (/\b(question|help|issue|problem)\b/i.test(value) && value.length < 30)
    hints.push(
      "Say what the question is about: the material, the stage or the place.",
    );
  if (PRICE_WORDS.test(value) && !PLACE_HINTS.test(value))
    hints.push("Name the state or city: a price means little without it.");
  return hints;
}

export function locationName(
  slug: string | null | undefined,
  locations: Pick<DiscussionLocation, "slug" | "name">[],
): string | null {
  if (!slug) return null;
  return locations.find((l) => l.slug === slug)?.name ?? null;
}

export function boardToolLink(
  board: Pick<DiscussionBoard, "tool_slug" | "tool_label"> | null | undefined,
): { href: string; label: string } | null {
  if (!board?.tool_slug || !board?.tool_label) return null;
  // Only an in-app route is a tool prompt; anything else would be an outbound
  // link dressed as a calculator.
  if (!board.tool_slug.startsWith("/")) return null;
  return { href: board.tool_slug, label: board.tool_label };
}

/** "3 hours ago", "yesterday", "12 Mar" — enough for a forum list, no library. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";
  const seconds = Math.max(
    0,
    Math.floor((now.getTime() - then.getTime()) / 1000),
  );
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Badge text a reader sees beside a name, or null for an ordinary member. */
export function badgeLabel(badge: string | null | undefined): string | null {
  switch (badge) {
    case "moderator":
      return "Moderator";
    case "verified_engineer":
      return "Verified engineer";
    case "verified_supplier":
      return "Verified supplier";
    default:
      return null;
  }
}
