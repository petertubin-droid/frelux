/**
 * Reading and writing site notices and automation rules. Every call returns
 * `{ data, error }` with a readable error rather than throwing, so the
 * dashboard can say what went wrong.
 */
import { supabase } from "@/lib/supabase";
import type { PublishedNotice, NoticePreferences } from "./delivery";
import { ALL_NOTICES_ON, toNoticePreferences } from "./delivery";
import type { SiteNotice, SiteNotificationRule } from "./rules";

const FULL_NOTICE_COLUMNS =
  "id, notice_key, title, body, category, href, show_banner, show_in_bell, published_at, expires_at";
const LEGACY_NOTICE_COLUMNS =
  "id, notice_key, title, body, category, published_at, expires_at";

type Result<T> = { data: T; error: string | null };

function message(error: unknown): string {
  if (!error) return "Something went wrong.";
  if (typeof error === "object" && error && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/**
 * Live notices the visitor may see (row security decides the audience).
 * Falls back to the original columns when the automation migration has not
 * been applied yet, so notices keep showing either way.
 */
export async function fetchPublishedNotices(
  limit = 5,
): Promise<PublishedNotice[]> {
  const run = async (columns: string) => {
    const nowIso = new Date().toISOString();
    return supabase
      .from("release_notices")
      .select(columns)
      .eq("is_active", true)
      .lte("published_at", nowIso)
      .gt("expires_at", nowIso)
      .order("published_at", { ascending: false })
      .limit(limit);
  };
  try {
    const full = await run(FULL_NOTICE_COLUMNS);
    if (!full.error && Array.isArray(full.data))
      return full.data as unknown as PublishedNotice[];
    const legacy = await run(LEGACY_NOTICE_COLUMNS);
    if (!legacy.error && Array.isArray(legacy.data))
      return legacy.data as unknown as PublishedNotice[];
  } catch {
    /* no notices rather than a broken page */
  }
  return [];
}

/** The signed-in visitor's price and feature switches; all on otherwise. */
export async function fetchNoticePreferences(
  userId: string | null | undefined,
): Promise<NoticePreferences> {
  if (!userId) return ALL_NOTICES_ON;
  try {
    const { data, error } = await supabase
      .from("notification_preferences")
      .select("price_update_notify, feature_release_notify")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return ALL_NOTICES_ON;
    return toNoticePreferences(data);
  } catch {
    return ALL_NOTICES_ON;
  }
}

// ---------------------------------------------------------------- admin

export async function listRules(): Promise<Result<SiteNotificationRule[]>> {
  const { data, error } = await supabase
    .from("site_notification_rules")
    .select("*")
    .order("created_at", { ascending: true });
  return {
    data: (data ?? []) as SiteNotificationRule[],
    error: error ? message(error) : null,
  };
}

export async function saveRule(
  id: string | undefined,
  row: Record<string, unknown>,
): Promise<Result<SiteNotificationRule | null>> {
  const query = id
    ? supabase.from("site_notification_rules").update(row).eq("id", id)
    : supabase.from("site_notification_rules").insert(row);
  const { data, error } = await query.select("*").single();
  return {
    data: (data ?? null) as SiteNotificationRule | null,
    error: error ? message(error) : null,
  };
}

export async function setRuleEnabled(
  id: string,
  enabled: boolean,
): Promise<Result<null>> {
  const { error } = await supabase
    .from("site_notification_rules")
    .update({ enabled })
    .eq("id", id);
  return { data: null, error: error ? message(error) : null };
}

export async function deleteRule(id: string): Promise<Result<null>> {
  const { error } = await supabase
    .from("site_notification_rules")
    .delete()
    .eq("id", id);
  return { data: null, error: error ? message(error) : null };
}

/** Publishes a reminder rule now, whatever its schedule. */
export async function publishReminderNow(id: string): Promise<Result<number>> {
  const { data, error } = await supabase.rpc("run_site_notification_reminders", {
    p_rule_id: id,
    p_force: true,
  });
  return { data: Number(data ?? 0), error: error ? message(error) : null };
}

export async function listNotices(limit = 100): Promise<Result<SiteNotice[]>> {
  const { data, error } = await supabase
    .from("release_notices")
    .select(
      "id, notice_key, title, body, category, href, audience, show_banner, show_in_bell, source, rule_id, is_active, published_at, expires_at",
    )
    .order("published_at", { ascending: false })
    .limit(limit);
  return {
    data: (data ?? []) as SiteNotice[],
    error: error ? message(error) : null,
  };
}

export async function insertNotice(
  row: Record<string, unknown>,
): Promise<Result<SiteNotice | null>> {
  const { data, error } = await supabase
    .from("release_notices")
    .insert(row)
    .select("*")
    .single();
  return {
    data: (data ?? null) as SiteNotice | null,
    error: error ? message(error) : null,
  };
}

export async function endNotice(id: string): Promise<Result<null>> {
  const { error } = await supabase
    .from("release_notices")
    .update({ is_active: false })
    .eq("id", id);
  return { data: null, error: error ? message(error) : null };
}

export async function deleteNotice(id: string): Promise<Result<null>> {
  const { error } = await supabase.from("release_notices").delete().eq("id", id);
  return { data: null, error: error ? message(error) : null };
}
