/**
 * Site notification automations: the rules an admin sets on the dashboard
 * and the notices they publish.
 *
 * The database does the publishing (see
 * supabase/migrations/20261225090000_site_notification_automations.sql).
 * This module mirrors its wording and timing rules so the dashboard can
 * preview a notice, check a rule before saving it and say when a reminder
 * next goes out, all without a round trip. Both sides are covered by tests
 * with the same expectations.
 */

export type RuleKind = "price_change" | "feature_release" | "reminder";
export type NoticeCategory =
  "update" | "price" | "feature" | "reminder" | "announcement";
export type NoticeAudience = "everyone" | "signed_in" | "admins";
export type NoticeSource =
  "manual" | "price_change" | "feature_release" | "reminder" | "test";
export type UpdateCategory = "feature" | "improvement" | "fix" | "security";

export interface SiteNotificationRule {
  id: string;
  kind: RuleKind;
  name: string;
  enabled: boolean;
  category: NoticeCategory;
  title_template: string;
  body_template: string;
  href: string | null;
  audience: NoticeAudience;
  show_banner: boolean;
  show_in_bell: boolean;
  lifetime_hours: number;
  threshold_pct: number | null;
  markets: string[] | null;
  update_categories: UpdateCategory[] | null;
  cadence_days: number | null;
  starts_at: string;
  ends_at: string | null;
  last_fired_at: string | null;
  last_occurrence: number | null;
  fire_count: number;
  created_at?: string;
  updated_at?: string;
}

/** What the editor holds: everything an admin can set. */
export type RuleDraft = Omit<
  SiteNotificationRule,
  | "id"
  | "last_fired_at"
  | "last_occurrence"
  | "fire_count"
  | "created_at"
  | "updated_at"
> & { id?: string };

export interface SiteNotice {
  id: string;
  notice_key: string | null;
  title: string;
  body: string;
  category: string | null;
  href?: string | null;
  audience?: NoticeAudience | null;
  show_banner?: boolean | null;
  show_in_bell?: boolean | null;
  source?: NoticeSource | null;
  rule_id?: string | null;
  is_active: boolean;
  published_at: string;
  expires_at: string;
}

export const TITLE_MAX = 140;
export const BODY_MAX = 400;
export const NAME_MAX = 80;
export const LIFETIME_MAX_HOURS = 720;

export const KIND_LABELS: Record<RuleKind, string> = {
  price_change: "Price changes",
  feature_release: "New features",
  reminder: "Reminder",
};

export const CATEGORY_LABELS: Record<NoticeCategory, string> = {
  update: "Update",
  price: "Price change",
  feature: "New feature",
  reminder: "Reminder",
  announcement: "Announcement",
};

export const AUDIENCE_LABELS: Record<NoticeAudience, string> = {
  everyone: "Everyone",
  signed_in: "Signed-in members",
  admins: "Admins only",
};

export const SOURCE_LABELS: Record<NoticeSource, string> = {
  manual: "Manual",
  price_change: "Price automation",
  feature_release: "Feature automation",
  reminder: "Reminder",
  test: "Test",
};

export const UPDATE_CATEGORIES: UpdateCategory[] = [
  "feature",
  "improvement",
  "fix",
  "security",
];

/** What each kind of rule can put in its title and message. */
export const PLACEHOLDERS: Record<
  RuleKind,
  Array<{ key: string; description: string; sample: string }>
> = {
  price_change: [
    { key: "prices", description: "How many prices moved today, e.g. 3 prices", sample: "3 prices" },
    { key: "material", description: "The material with the largest move", sample: "Cement 50kg" },
    { key: "change", description: "Its change, e.g. +6.2%", sample: "+6.2%" },
    { key: "market", description: "Its market, when known", sample: "Nigeria" },
    { key: "in_market", description: "“ in Nigeria”, or nothing when the market is unknown", sample: " in Nigeria" },
  ],
  feature_release: [
    { key: "title", description: "The product update's title", sample: "Fence calculator" },
    { key: "summary", description: "Its summary", sample: "Price a fence in a minute." },
    { key: "area", description: "The part of Frelux it changes", sample: "Calculators" },
  ],
  reminder: [
    { key: "date", description: "Today's date, e.g. 24 Dec 2026", sample: "24 Dec 2026" },
  ],
};

export function sampleVars(kind: RuleKind): Record<string, string> {
  return Object.fromEntries(PLACEHOLDERS[kind].map((p) => [p.key, p.sample]));
}

/** Same as public.site_notification_render: fill known keys, tidy spaces. */
export function renderTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  let out = template ?? "";
  for (const [key, value] of Object.entries(vars)) {
    out = out.split(`{${key}}`).join(String(value ?? ""));
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Placeholders in a template this kind of rule cannot fill. */
export function unknownPlaceholders(template: string, kind: RuleKind): string[] {
  const known = new Set(PLACEHOLDERS[kind].map((p) => p.key));
  const found = new Set<string>();
  for (const match of (template ?? "").matchAll(/\{([a-z_]+)\}/gi)) {
    if (!known.has(match[1])) found.add(match[1]);
  }
  return [...found];
}

/** Links stay on the site: "/pricing", never "//x" or "https://x". */
export function isSitePath(href: string | null | undefined): boolean {
  if (href == null || href === "") return true;
  return /^\/([^/\\]|$)/.test(href);
}

export function normaliseHref(href: string | null | undefined): string | null {
  const trimmed = (href ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

/** Comma or newline separated market names, trimmed and de-duplicated. */
export function parseMarkets(text: string): string[] | null {
  const seen = new Map<string, string>();
  for (const part of text.split(/[,\n]/)) {
    const name = part.trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return seen.size ? [...seen.values()] : null;
}

export type RuleErrors = Partial<Record<keyof RuleDraft | "channels", string>>;

/** Everything the database would refuse, said in words, plus typos it would not. */
export function validateRule(draft: RuleDraft): RuleErrors {
  const errors: RuleErrors = {};
  const name = draft.name?.trim() ?? "";
  if (!name) errors.name = "Give the rule a name.";
  else if (name.length > NAME_MAX) errors.name = `Keep the name under ${NAME_MAX} characters.`;

  const title = draft.title_template?.trim() ?? "";
  if (!title) errors.title_template = "A notice needs a title.";
  else if (title.length > TITLE_MAX)
    errors.title_template = `Keep the title under ${TITLE_MAX} characters.`;
  else {
    const unknown = unknownPlaceholders(title, draft.kind);
    if (unknown.length)
      errors.title_template = `Unknown placeholder: {${unknown[0]}}.`;
  }

  const body = draft.body_template ?? "";
  if (body.length > BODY_MAX)
    errors.body_template = `Keep the message under ${BODY_MAX} characters.`;
  else {
    const unknown = unknownPlaceholders(body, draft.kind);
    if (unknown.length)
      errors.body_template = `Unknown placeholder: {${unknown[0]}}.`;
  }

  if (!isSitePath(normaliseHref(draft.href)))
    errors.href = "Use a page on this site, starting with /.";

  if (!draft.show_banner && !draft.show_in_bell)
    errors.channels = "Show it in the banner, the bell or both.";

  const life = Number(draft.lifetime_hours);
  if (!Number.isInteger(life) || life < 1 || life > LIFETIME_MAX_HOURS)
    errors.lifetime_hours = `Show it for 1 to ${LIFETIME_MAX_HOURS} hours.`;

  if (draft.kind === "price_change") {
    const t = Number(draft.threshold_pct);
    if (draft.threshold_pct == null || !Number.isFinite(t) || t < 0.1 || t > 1000)
      errors.threshold_pct = "Set a threshold between 0.1% and 1000%.";
  }

  if (draft.kind === "reminder") {
    const c = Number(draft.cadence_days);
    if (draft.cadence_days == null || !Number.isInteger(c) || c < 1 || c > 365)
      errors.cadence_days = "Repeat every 1 to 365 days.";
  }

  const start = Date.parse(draft.starts_at);
  if (!Number.isFinite(start)) errors.starts_at = "Choose a start date.";
  if (draft.ends_at) {
    const end = Date.parse(draft.ends_at);
    if (!Number.isFinite(end)) errors.ends_at = "That end date is not valid.";
    else if (Number.isFinite(start) && end <= start)
      errors.ends_at = "End after the start.";
  }
  return errors;
}

const DAY_MS = 86_400_000;

/**
 * When a reminder next goes out, mirroring run_site_notification_reminders:
 * occurrence n is due from starts_at + n × cadence; the hourly job publishes
 * each one once. Null when paused, finished or not a reminder.
 */
export function nextReminderAt(
  rule: Pick<
    SiteNotificationRule,
    "kind" | "enabled" | "cadence_days" | "starts_at" | "ends_at" | "last_occurrence"
  >,
  now: Date,
): Date | null {
  if (rule.kind !== "reminder" || !rule.enabled || !rule.cadence_days) return null;
  const start = Date.parse(rule.starts_at);
  if (!Number.isFinite(start)) return null;
  const step = rule.cadence_days * DAY_MS;
  const t = now.getTime();
  let occurrence: number;
  if (t < start) occurrence = 0;
  else {
    const current = Math.floor((t - start) / step);
    occurrence =
      rule.last_occurrence != null && rule.last_occurrence >= current
        ? current + 1
        : current;
  }
  const at = start + occurrence * step;
  if (rule.ends_at) {
    const end = Date.parse(rule.ends_at);
    if (Number.isFinite(end) && at >= end) return null;
  }
  return new Date(at);
}

export type NoticeStatus = "live" | "scheduled" | "ended" | "expired";

export function noticeStatus(
  notice: Pick<SiteNotice, "is_active" | "published_at" | "expires_at">,
  now: Date,
): NoticeStatus {
  if (!notice.is_active) return "ended";
  const t = now.getTime();
  if (Date.parse(notice.expires_at) <= t) return "expired";
  if (Date.parse(notice.published_at) > t) return "scheduled";
  return "live";
}

/** A one-line description of what a rule does, for its card. */
export function describeRule(rule: SiteNotificationRule | RuleDraft): string {
  const where = [rule.show_banner && "banner", rule.show_in_bell && "bell"]
    .filter(Boolean)
    .join(" and ");
  const who = AUDIENCE_LABELS[rule.audience].toLowerCase();
  if (rule.kind === "price_change") {
    const markets = rule.markets?.length ? ` in ${rule.markets.join(", ")}` : "";
    return `When a price moves ${rule.threshold_pct ?? "?"}% or more${markets}, tells ${who} in the ${where}. One notice a day.`;
  }
  if (rule.kind === "feature_release") {
    const cats = rule.update_categories?.length
      ? rule.update_categories.join(", ")
      : "any";
    return `When a product update (${cats}) is published, tells ${who} in the ${where}.`;
  }
  const days = rule.cadence_days === 1 ? "day" : `${rule.cadence_days ?? "?"} days`;
  return `Every ${days}, tells ${who} in the ${where}.`;
}

function localInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** datetime-local value (local time) for an ISO time, or "" when empty. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  return Number.isFinite(t) ? localInput(new Date(t)) : "";
}

/** ISO time for a datetime-local value, or null when empty or invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** Starting points for the three kinds of rule. Every preset starts off. */
export function presetRule(kind: RuleKind, now = new Date()): RuleDraft {
  const base = {
    enabled: false,
    href: null,
    audience: "everyone" as NoticeAudience,
    show_banner: true,
    show_in_bell: true,
    lifetime_hours: 24,
    threshold_pct: null,
    markets: null,
    update_categories: null,
    cadence_days: null,
    starts_at: now.toISOString(),
    ends_at: null,
  };
  if (kind === "price_change") {
    return {
      ...base,
      kind,
      name: "Price changes of 5% or more",
      category: "price",
      title_template: "{prices} changed today",
      body_template: "Largest move: {material} {change}{in_market}. Check your estimates.",
      href: "/material-prices",
      threshold_pct: 5,
      show_banner: false,
    };
  }
  if (kind === "feature_release") {
    return {
      ...base,
      kind,
      name: "Announce new features",
      category: "feature",
      title_template: "New: {title}",
      body_template: "{summary}",
      update_categories: ["feature", "improvement"],
      lifetime_hours: 72,
    };
  }
  return {
    ...base,
    kind,
    name: "Weekly feature reminder",
    category: "reminder",
    title_template: "Did you know? Quote Check compares contractor prices",
    body_template: "Paste a quote and see which lines are above the market price.",
    href: "/quote-check",
    cadence_days: 7,
    audience: "signed_in",
    show_banner: false,
  };
}

/** A rule as the editor's draft. */
export function toDraft(rule: SiteNotificationRule): RuleDraft {
  return {
    id: rule.id,
    kind: rule.kind,
    name: rule.name,
    enabled: rule.enabled,
    category: rule.category,
    title_template: rule.title_template,
    body_template: rule.body_template ?? "",
    href: rule.href,
    audience: rule.audience,
    show_banner: rule.show_banner,
    show_in_bell: rule.show_in_bell,
    lifetime_hours: rule.lifetime_hours,
    threshold_pct: rule.threshold_pct,
    markets: rule.markets,
    update_categories: rule.update_categories,
    cadence_days: rule.cadence_days,
    starts_at: rule.starts_at,
    ends_at: rule.ends_at,
  };
}

/** The columns written for a draft: only those its kind uses. */
export function draftToRow(draft: RuleDraft) {
  return {
    kind: draft.kind,
    name: draft.name.trim(),
    enabled: draft.enabled,
    category: draft.category,
    title_template: draft.title_template.trim(),
    body_template: (draft.body_template ?? "").trim(),
    href: normaliseHref(draft.href),
    audience: draft.audience,
    show_banner: draft.show_banner,
    show_in_bell: draft.show_in_bell,
    lifetime_hours: Number(draft.lifetime_hours),
    threshold_pct:
      draft.kind === "price_change" ? Number(draft.threshold_pct) : null,
    markets:
      draft.kind === "price_change" && draft.markets?.length
        ? draft.markets
        : null,
    update_categories:
      draft.kind === "feature_release" && draft.update_categories?.length
        ? draft.update_categories
        : null,
    cadence_days: draft.kind === "reminder" ? Number(draft.cadence_days) : null,
    starts_at: draft.starts_at,
    ends_at: draft.ends_at || null,
  };
}

// ---------------------------------------------------------------------------
// Manual notices
// ---------------------------------------------------------------------------

export interface ComposeDraft {
  category: NoticeCategory;
  title: string;
  body: string;
  href: string;
  audience: NoticeAudience;
  show_banner: boolean;
  show_in_bell: boolean;
  /** Empty means now. */
  publish_at: string | null;
  duration_hours: number;
}

export type ComposeErrors = Partial<Record<keyof ComposeDraft | "channels", string>>;

export function validateCompose(draft: ComposeDraft, now: Date): ComposeErrors {
  const errors: ComposeErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "A notice needs a title.";
  else if (title.length > TITLE_MAX)
    errors.title = `Keep the title under ${TITLE_MAX} characters.`;
  if (draft.body.length > BODY_MAX)
    errors.body = `Keep the message under ${BODY_MAX} characters.`;
  if (!isSitePath(normaliseHref(draft.href)))
    errors.href = "Use a page on this site, starting with /.";
  if (!draft.show_banner && !draft.show_in_bell)
    errors.channels = "Show it in the banner, the bell or both.";
  const d = Number(draft.duration_hours);
  if (!Number.isInteger(d) || d < 1 || d > LIFETIME_MAX_HOURS)
    errors.duration_hours = `Show it for 1 to ${LIFETIME_MAX_HOURS} hours.`;
  if (draft.publish_at) {
    const t = Date.parse(draft.publish_at);
    if (!Number.isFinite(t)) errors.publish_at = "That date is not valid.";
    else if (t < now.getTime() - 60_000)
      errors.publish_at = "Choose a time in the future, or publish now.";
  }
  return errors;
}

export function composeToRow(
  draft: ComposeDraft,
  now: Date,
  createdBy: string | null,
) {
  const published = draft.publish_at ? new Date(draft.publish_at) : now;
  return {
    title: draft.title.trim(),
    body: draft.body.trim(),
    category: draft.category,
    href: normaliseHref(draft.href),
    audience: draft.audience,
    show_banner: draft.show_banner,
    show_in_bell: draft.show_in_bell,
    source: "manual" as NoticeSource,
    created_by: createdBy,
    is_active: true,
    published_at: published.toISOString(),
    expires_at: new Date(
      published.getTime() + Number(draft.duration_hours) * 3_600_000,
    ).toISOString(),
  };
}

/** A preview of a rule's notice as admins-only, short-lived test row. */
export const TEST_NOTICE_MINUTES = 30;

export function testNoticeRow(
  rule: SiteNotificationRule | RuleDraft,
  now: Date,
  createdBy: string | null,
) {
  const vars = sampleVars(rule.kind);
  return {
    notice_key: `test:${rule.id ?? "draft"}:${now.getTime()}`,
    title: `[Test] ${renderTemplate(rule.title_template, vars)}`.slice(0, TITLE_MAX),
    body: renderTemplate(rule.body_template ?? "", vars).slice(0, BODY_MAX),
    category: rule.category,
    href: normaliseHref(rule.href),
    audience: "admins" as NoticeAudience,
    show_banner: rule.show_banner,
    show_in_bell: rule.show_in_bell,
    source: "test" as NoticeSource,
    rule_id: rule.id ?? null,
    created_by: createdBy,
    is_active: true,
    published_at: now.toISOString(),
    expires_at: new Date(now.getTime() + TEST_NOTICE_MINUTES * 60_000).toISOString(),
  };
}
