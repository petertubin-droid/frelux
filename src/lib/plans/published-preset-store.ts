/**
 * Reading and writing admin-published plan presets.
 *
 * Authorisation is the database's: anyone may read published rows, and only an
 * admin (public.is_admin()) may read drafts or write. A bug here cannot publish
 * a plan for a visitor because the policies refuse the write.
 */
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase-lazy";
import {
  registerPublishedPresets,
  rowForDraft,
  type PresetDraft,
  type PublishedPresetRow,
  type PublishedPresetStatus,
} from "./published-presets";

export const PLAN_PRESETS_TABLE = "building_plan_presets";
export const PLAN_PRESETS_BUCKET = "plan-presets";
export const PLAN_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const PLAN_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "image/svg+xml"];

let loading: Promise<PublishedPresetRow[]> | null = null;

/** Supabase errors are plain objects; the admin screen shows an Error's message. */
function fail(error: { message?: string } | Error): never {
  throw error instanceof Error ? error : new Error(error.message || "The database refused the change.");
}

/** Load published rows into the registry once per page load. Never throws. */
export function loadPublishedPresets(force = false): Promise<PublishedPresetRow[]> {
  if (!isSupabaseConfigured) return Promise.resolve([]);
  if (loading && !force) return loading;
  loading = (async () => {
    try {
      const supabase = await getSupabase();
      const { data, error } = await supabase
        .from(PLAN_PRESETS_TABLE)
        .select("*")
        .eq("status", "published")
        .order("published_at", { ascending: true });
      if (error) fail(error);
      const rows = (data ?? []) as PublishedPresetRow[];
      registerPublishedPresets(rows);
      return rows;
    } catch {
      // The catalogue plans still render; a failed read must not break a page.
      loading = null;
      return [];
    }
  })();
  return loading;
}

/** Every row, drafts included. Admin only (the policy refuses anyone else). */
export async function listAllPresets(): Promise<PublishedPresetRow[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from(PLAN_PRESETS_TABLE)
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) fail(error);
  return (data ?? []) as PublishedPresetRow[];
}

export async function getPreset(id: string): Promise<PublishedPresetRow | null> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from(PLAN_PRESETS_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) fail(error);
  return (data as PublishedPresetRow | null) ?? null;
}

/** Save a draft; an id updates that row, no id inserts a new one. */
export async function savePreset(
  draft: PresetDraft,
  status: PublishedPresetStatus,
  options: { id?: string | null; slug?: string; extraction?: unknown; createdBy?: string | null } = {},
): Promise<PublishedPresetRow> {
  const supabase = await getSupabase();
  const row = rowForDraft(draft, status, {
    slug: options.slug,
    extraction: options.extraction,
    createdBy: options.createdBy,
  });
  const query = options.id
    ? supabase.from(PLAN_PRESETS_TABLE).update(row).eq("id", options.id).select("*").single()
    : supabase.from(PLAN_PRESETS_TABLE).insert(row).select("*").single();
  const { data, error } = await query;
  if (error) fail(error);
  // The site and the calculators pick the change up without a reload.
  await loadPublishedPresets(true);
  return data as PublishedPresetRow;
}

export async function setPresetStatus(id: string, status: PublishedPresetStatus): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.from(PLAN_PRESETS_TABLE).update({ status }).eq("id", id);
  if (error) fail(error);
  await loadPublishedPresets(true);
}

export async function deletePreset(id: string): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.from(PLAN_PRESETS_TABLE).delete().eq("id", id);
  if (error) fail(error);
  await loadPublishedPresets(true);
}

/** Refuse a file before it is uploaded or sent to the model. */
export function checkPlanFile(file: { type: string; size: number }): string | null {
  if (!PLAN_IMAGE_TYPES.includes(file.type)) {
    return "Upload a PNG, JPEG, WebP, SVG or PDF drawing.";
  }
  if (file.size > PLAN_IMAGE_MAX_BYTES) return "The drawing must be 10 MB or smaller.";
  if (file.size === 0) return "The file is empty.";
  return null;
}

/** Upload the source drawing; returns its storage path and public URL. */
export async function uploadPlanImage(file: File): Promise<{ path: string; url: string }> {
  const problem = checkPlanFile(file);
  if (problem) throw new Error(problem);
  const supabase = await getSupabase();
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `drawings/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from(PLAN_PRESETS_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) fail(error);
  const { data } = supabase.storage.from(PLAN_PRESETS_BUCKET).getPublicUrl(path);
  return { path, url: data.publicUrl };
}
