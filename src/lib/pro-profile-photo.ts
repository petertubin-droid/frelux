/**
 * Pro Connect profile photo.
 *
 * A profile photo is compulsory: registration cannot continue without one,
 * and a profile without one is never indexed by search engines or listed in
 * the sitemap (see isProProfileIndexable and migration 20270102220000).
 *
 * Photos go into the public "pro-portfolio" bucket under the profile's own
 * folder ("<profile id>/profile-photo-…"), which the bucket's upload rule
 * already limits to the profile's owner, to images, and to 10 MB.
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export const PROFILE_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;
export const PROFILE_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PROFILE_PHOTO_ACCEPT = PROFILE_PHOTO_TYPES.join(",");

/** Same test as the database rule: a non-empty https address. */
export function hasProfilePhoto(
  profile: { profile_image_url?: string | null } | null | undefined,
): boolean {
  const url = String(profile?.profile_image_url ?? "").trim();
  return /^https:\/\/\S+$/i.test(url);
}

export type ProfilePhotoProblem = "missing" | "type" | "size";

export function checkProfilePhoto(
  file: File | null | undefined,
): ProfilePhotoProblem | null {
  if (!file) return "missing";
  if (!(PROFILE_PHOTO_TYPES as readonly string[]).includes(file.type))
    return "type";
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return "size";
  return null;
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

/**
 * Uploads the photo and saves its address on the profile. Returns the public
 * URL, or throws when the file is refused, the upload fails or the profile
 * cannot be saved.
 */
export async function uploadProProfilePhoto(
  profileId: string,
  file: File,
): Promise<string> {
  const problem = checkProfilePhoto(file);
  if (problem) throw new Error(`profile-photo-${problem}`);
  if (!isSupabaseConfigured) throw new Error("profile-photo-unavailable");
  const path = `${profileId}/profile-photo-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${EXT[file.type] ?? "jpg"}`;
  const bucket = supabase.storage.from("pro-portfolio");
  const { error: upErr } = await bucket.upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (upErr) throw new Error("profile-photo-upload");
  const { data } = bucket.getPublicUrl(path);
  const url = data?.publicUrl;
  if (!url) throw new Error("profile-photo-upload");
  const { error } = await supabase
    .from("pro_profiles")
    .update({ profile_image_url: url })
    .eq("id", profileId);
  if (error) throw new Error("profile-photo-save");
  return url;
}
