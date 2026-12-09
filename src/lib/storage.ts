/**
 * Marketplace storage.
 *
 * One bucket, `marketplace-products`, holds every listing photograph. Two rules
 * learned from the way this used to fail:
 *
 * - An upload that is refused says why. The old code caught a missing bucket and
 *   quietly returned a base64 data URL, so the listing saved with a megabytes-long
 *   string in the images column and the photograph never appeared anywhere else.
 *   A refusal is now an error the seller can read.
 * - The folder is the seller's user id, which is what the storage policies check
 *   before they let anyone update or delete the file.
 */
import { supabase } from "@/lib/supabase";

export const MARKETPLACE_BUCKET = "marketplace-products";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif", "avif"];

function extensionOf(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXTENSIONS.includes(ext) ? ext : "jpg";
}

function explainStorageError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("row-level security") || lower.includes("policy")) {
    return "The storage policy for marketplace photographs is not applied to this database yet, so the upload was refused.";
  }
  if (lower.includes("bucket")) {
    return "The marketplace photo bucket is missing from this project.";
  }
  if (lower.includes("exceeded") || lower.includes("too large")) {
    return "That photograph is larger than the bucket allows.";
  }
  return message;
}

/** True for an http(s) address that can be shown as an image. */
export function isImageUrl(value: string): boolean {
  // A page address is not an image: it would render as a broken photograph in
  // the listing, so the extension has to be one an image actually uses.
  return /^https?:\/\/\S+\.(png|jpe?g|webp|gif|avif|svg)(\?\S*)?$/i.test(
    value.trim(),
  );
}

/**
 * Upload one photograph and return its public URL.
 *
 * @param folder optional subfolder inside the seller's own folder, e.g. "shops".
 */
export async function uploadProductImage(
  file: File,
  folder?: string,
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to upload photographs.");

  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file: JPG, PNG or WebP.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Each photograph must be under 5 MB.");
  }

  const ext = extensionOf(file.name);
  const sub = folder ? `${folder.replace(/^\/+|\/+$/g, "")}/` : "";
  const path = `${user.id}/${sub}${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${ext}`;

  const { error } = await supabase.storage
    .from(MARKETPLACE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });

  if (error) throw new Error(explainStorageError(error.message));

  const { data } = supabase.storage.from(MARKETPLACE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Photographs already in the bucket, newest first, for the gallery picker.
 *
 * The seller's own folder is listed first so the photograph they uploaded last
 * week is one tap away. The bucket root is listed as well because older listings
 * stored files there before folders were introduced.
 */
export async function listMarketplaceImages(limit = 60): Promise<string[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const folders = user ? [user.id, ""] : [""];
  const seen = new Set<string>();
  const urls: string[] = [];

  for (const folder of folders) {
    const { data, error } = await supabase.storage
      .from(MARKETPLACE_BUCKET)
      .list(folder, {
        limit,
        sortBy: { column: "created_at", order: "desc" },
      });
    if (error) continue;

    for (const entry of data ?? []) {
      const ext = entry.name.split(".").pop()?.toLowerCase() ?? "";
      // Folders come back as entries without an extension; skip them.
      if (!IMAGE_EXTENSIONS.includes(ext)) continue;
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (seen.has(path)) continue;
      seen.add(path);
      const { data: pub } = supabase.storage
        .from(MARKETPLACE_BUCKET)
        .getPublicUrl(path);
      urls.push(pub.publicUrl);
      if (urls.length >= limit) return urls;
    }
  }

  return urls;
}
