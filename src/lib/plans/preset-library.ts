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

export async function listAccountPresets(
  userId: string,
): Promise<AccountPreset[]> {
  if (!isSupabaseConfigured || !userId) return [];
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("plan_studio_presets")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as AccountPresetRow[]).map(toAccountPreset);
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
