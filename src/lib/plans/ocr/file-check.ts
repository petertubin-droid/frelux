/**
 * Which photographs the drawing reader accepts, checked before any OCR runs so a
 * PDF, an iPhone HEIC photo or a 40 MB scan gets a plain answer, not a stalled tab.
 */

/** The image types the recogniser decodes in every browser. */
export const OCR_ACCEPTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/bmp",
] as const;

/** A photograph larger than this is refused before reading, so a phone cannot stall. */
export const OCR_MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Why a chosen file cannot be read, or null when it can. */
export function fileProblem(file: File): string | null {
  const type = (file.type || "").toLowerCase();
  if (
    !OCR_ACCEPTED_TYPES.includes(type as (typeof OCR_ACCEPTED_TYPES)[number])
  ) {
    if (/heic|heif/.test(type) || /\.hei[cf]$/i.test(file.name)) {
      return "HEIC photos cannot be read in the browser. Export the photo as JPG or PNG, or take a screenshot of it, and choose that instead.";
    }
    if (type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      return "PDF drawings are not read directly. Export the plan page as PNG or JPG, or take a screenshot of it, and choose that instead.";
    }
    return "That file is not an image the reader can open. Choose a PNG, JPG, WebP or BMP image.";
  }
  if (file.size > OCR_MAX_FILE_BYTES) {
    return "That image is larger than 20 MB. A smaller photo of the drawing reads just as well and much faster.";
  }
  return null;
}
