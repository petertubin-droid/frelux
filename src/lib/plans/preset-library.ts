/**
 * Presets saved to an account.
 *
 * The browser save is the guest path: it survives a reload on one machine and
 * nothing else. This is the other path: a row per preset, owned by one user,
 * readable and writable only by that user, so a plan drawn on a phone opens on a
 * laptop and survives clearing site data.
 *
 * The drawing is stored as JSONB because it is a document, not a set of columns:
 * adding a field to a room must not need a migration. The row keeps the few
 * things a list needs to show without parsing the document (name, floors, type),
 * and those are derived from the document at save time rather than typed in.
 *
 * Authorisation is the database's, not this module's. The policies on
 * plan_studio_presets reject a row that is not the caller's, so a bug here cannot
 * reach another account's work.
 */
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase-lazy";
import { floorCount, type PresetDocument } from "./preset-document";

export interface AccountPreset {
  id: string;
  name: string;
  description: string;
  typeKey: string | null;
  floors: number;
  document: PresetDocument;
  updatedAt: string;
}

/** A row as the table stores it. */
export interface AccountPresetRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  type_key: string | null;
  floors: number;
  document: PresetDocument;
  created_at: string;
  updated_at: string;
}

/** A row as the page reads it. Pure, so it can be tested without a database. */
export function toAccountPreset(row: AccountPresetRow): AccountPreset {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    typeKey: row.type_key ?? null,
    floors: row.floors ?? 1,
    document: row.document,
    updatedAt: row.updated_at,
  };
}

/** The columns a save writes. Derived from the document, never typed in. */
export function presetRowFor(
  userId: string,
  document: PresetDocument,
): Omit<AccountPresetRow, "id" | "created_at" | "updated_at"> {
  return {
    user_id: userId,
    name: document.name.trim() || "Untitled plan",
    description: document.description ?? "",
    type_key: document.typeKey ?? null,
    floors: floorCount(document),
    document,
  };
}

/** True when the account library can be used at all. */
export function accountLibraryAvailable(): boolean {
  return isSupabaseConfigured;
}

/** How many presets one page of the account library reads. */
export const ACCOUNT_PAGE_SIZE = 20;

/** Where the next page starts: the last preset already shown. */
export interface AccountCursor {
  updatedAt: string;
  id: string;
}

export interface AccountPresetPage {
  entries: AccountPreset[];
  /** Null when this page reached the end of the library. */
  nextCursor: AccountCursor | null;
}

/**
 * The PostgREST filter for "older than the cursor", newest first with the id
 * breaking ties. A cursor rather than an offset, so a save or a delete between
 * two pages neither repeats a preset nor skips one.
 */
export function accountCursorFilter(cursor: AccountCursor): string {
  const at = JSON.stringify(cursor.updatedAt);
  const id = JSON.stringify(cursor.id);
  return `updated_at.lt.${at},and(updated_at.eq.${at},id.lt.${id})`;
}

/**
 * One page from the rows a query returned. The query asks for one row more
 * than a page, so a further page is known to exist without a count.
 */
export function accountPageFrom(
  rows: AccountPresetRow[],
  pageSize: number = ACCOUNT_PAGE_SIZE,
): AccountPresetPage {
  const entries = rows.slice(0, pageSize).map(toAccountPreset);
  const last = entries[entries.length - 1];
  return {
    entries,
    nextCursor:
      rows.length > pageSize && last
        ? { updatedAt: last.updatedAt, id: last.id }
        : null,
  };
}

/**
 * The list after another page arrives. A preset already shown (saved during
 * this session and moved to the top) is not listed twice.
 */
export function mergeAccountPage(
  shown: AccountPreset[],
  page: AccountPreset[],
): AccountPreset[] {
  const seen = new Set(shown.map((entry) => entry.id));
  return [...shown, ...page.filter((entry) => !seen.has(entry.id))];
}

/**
 * One page of the account library, newest first. Pass the previous page's
 * cursor for the next one.
 */
export async function listAccountPresets(
  userId: string,
  cursor: AccountCursor | null = null,
  pageSize: number = ACCOUNT_PAGE_SIZE,
): Promise<AccountPresetPage> {
  if (!isSupabaseConfigured || !userId)
    return { entries: [], nextCursor: null };
  const supabase = await getSupabase();
  let query = supabase
    .from("plan_studio_presets")
    .select("*")
    .eq("user_id", userId);
  if (cursor) query = query.or(accountCursorFilter(cursor));
  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (error) throw error;
  return accountPageFrom((data ?? []) as AccountPresetRow[], pageSize);
}

/**
 * Save the drawing to the account. Passing an id updates that preset; leaving it
 * out creates a new one, so saving twice never silently overwrites a different
 * plan.
 */
export async function saveAccountPreset(
  userId: string,
  document: PresetDocument,
  existingId?: string | null,
): Promise<AccountPreset> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  if (!userId) throw new Error("Sign in to save to your library");
  const supabase = await getSupabase();
  const row = presetRowFor(userId, document);
  const query = existingId
    ? supabase
        .from("plan_studio_presets")
        .update(row)
        .eq("id", existingId)
        .eq("user_id", userId)
        .select("*")
        .single()
    : supabase.from("plan_studio_presets").insert(row).select("*").single();
  const { data, error } = await query;
  if (error) throw error;
  return toAccountPreset(data as AccountPresetRow);
}

export async function deleteAccountPreset(
  userId: string,
  id: string,
): Promise<void> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("plan_studio_presets")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}
