/**
 * FRELUX Discussions: photo preparation.
 *
 * A site photo from a phone camera is 3-6 MB and a thread page carries several.
 * Phase 2 asks for a forum that loads on a Nigerian mobile network, so every
 * upload is redrawn at a readable size and re-encoded as webp before it leaves
 * the device. Nothing here touches the network: it returns a Blob and the
 * caller uploads it.
 */

export const DISCUSSION_IMAGE_MAX_EDGE = 1600;
export const DISCUSSION_IMAGE_QUALITY = 0.82;
/** Matches the bucket's file_size_limit (5 MB) with room for the encoder. */
export const DISCUSSION_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DISCUSSION_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export interface CompressedImage {
  blob: Blob | null;
  width: number;
  height: number;
  error: string | null;
}

/** The size a photo is redrawn at, keeping its aspect ratio. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge = DISCUSSION_IMAGE_MAX_EDGE,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= maxEdge)
    return { width: Math.round(width), height: Math.round(height) };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function isSupportedDiscussionImage(file: {
  type?: string;
  size?: number;
}): { ok: boolean; error: string | null } {
  if (file.type && !DISCUSSION_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, error: "Use a JPG, PNG or webp photo." };
  }
  if (typeof file.size === "number" && file.size > 25 * 1024 * 1024) {
    return {
      ok: false,
      error: "That photo is over 25 MB. Pick a smaller one.",
    };
  }
  return { ok: true, error: null };
}

/**
 * Redraws a photo and re-encodes it as webp.
 *
 * Falls back to the original blob when the platform cannot decode or encode
 * (an old browser, or a test environment without canvas): a thread with a
 * slightly heavy photo beats a thread that refuses the photo.
 */
export async function compressDiscussionImage(
  file: Blob,
  options: { maxEdge?: number; quality?: number } = {},
): Promise<CompressedImage> {
  const maxEdge = options.maxEdge ?? DISCUSSION_IMAGE_MAX_EDGE;
  const quality = options.quality ?? DISCUSSION_IMAGE_QUALITY;
  const supported = isSupportedDiscussionImage({
    type: file.type,
    size: file.size,
  });
  if (!supported.ok)
    return { blob: null, width: 0, height: 0, error: supported.error };

  if (
    typeof document === "undefined" ||
    typeof createImageBitmap !== "function"
  ) {
    return {
      blob: file,
      width: 0,
      height: 0,
      error:
        file.size > DISCUSSION_IMAGE_MAX_BYTES
          ? "That photo is too large for this browser to prepare."
          : null,
    };
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const size = fitWithin(bitmap.width, bitmap.height, maxEdge);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no 2d context");
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality),
    );
    if (!blob) throw new Error("no blob");
    // A "compressed" file bigger than the original is not an improvement.
    const chosen = blob.size < file.size ? blob : file;
    return {
      blob: chosen,
      width: size.width,
      height: size.height,
      error: null,
    };
  } catch {
    return {
      blob: file,
      width: 0,
      height: 0,
      error:
        file.size > DISCUSSION_IMAGE_MAX_BYTES
          ? "That photo is too large to upload. Pick a smaller one."
          : null,
    };
  } finally {
    bitmap?.close?.();
  }
}
