/**
 * The one photograph field for marketplace listings.
 *
 * A seller can add a photograph three ways, because each one is the fastest in a
 * different situation: uploading from the phone or computer, reusing one already
 * in the bucket, or pasting a link when the photograph lives elsewhere. The admin
 * listing form uses the same field, so an administrator no longer has to find a
 * URL by hand.
 *
 * The field owns no listing data: it takes the current URLs and hands back the
 * next array, so the form keeps control of validation and submission.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Trash2, Upload } from "lucide-react";
import {
  listMarketplaceImages,
  uploadProductImage,
  isImageUrl,
} from "@/lib/storage";
import { getSafeError } from "@/lib/safeError";

export type ImageSource = "upload" | "gallery" | "link";

export interface ImageUploadFieldProps {
  value: string[];
  onChange: (next: string[]) => void;
  /** Maximum photographs the listing may carry. */
  max?: number;
  label?: string;
  hint?: string;
  required?: boolean;
  /** Subfolder inside the seller's own folder, e.g. "shops". */
  folder?: string;
  /** Copy for the "no photographs yet" line in the gallery. */
  emptyGalleryMessage?: string;
}

const SOURCES: { key: ImageSource; label: string; icon: typeof Upload }[] = [
  { key: "upload", label: "Upload", icon: Upload },
  { key: "gallery", label: "Gallery", icon: ImagePlus },
  { key: "link", label: "Link", icon: Link2 },
];

export default function ImageUploadField({
  value,
  onChange,
  max = 8,
  label = "Photographs",
  hint = "The first photograph is the cover. JPG, PNG or WebP, up to 5 MB each.",
  required = false,
  folder,
  emptyGalleryMessage = "No photographs in the gallery yet. Upload one and it will appear here next time.",
}: ImageUploadFieldProps) {
  const fieldId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<ImageSource>("upload");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<string[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [link, setLink] = useState("");

  const atLimit = value.length >= max;

  const add = useCallback(
    (urls: string[]) => {
      const next = [...value];
      for (const url of urls) {
        if (next.length >= max) break;
        if (!next.includes(url)) next.push(url);
      }
      onChange(next);
    },
    [value, onChange, max],
  );

  const loadGallery = useCallback(async () => {
    setGalleryLoading(true);
    setError(null);
    try {
      setGallery(await listMarketplaceImages(60));
    } catch (e) {
      setError(getSafeError(e, "The gallery could not be read."));
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (source === "gallery" && gallery.length === 0 && !galleryLoading) {
      void loadGallery();
    }
  }, [source, gallery.length, galleryLoading, loadGallery]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        if (value.length + uploaded.length >= max) {
          setError(`A listing can carry ${max} photographs.`);
          break;
        }
        uploaded.push(await uploadProductImage(file, folder));
      }
    } catch (e) {
      setError(getSafeError(e, "The photograph could not be uploaded."));
    } finally {
      if (uploaded.length > 0) add(uploaded);
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function addLink() {
    const url = link.trim();
    if (!url) return;
    if (!isImageUrl(url)) {
      setError("Paste a full address starting with http:// or https://.");
      return;
    }
    setError(null);
    add([url]);
    setLink("");
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div data-testid="image-upload-field">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={`${fieldId}-file`}
          className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
        >
          {label}
          {required ? " *" : ""}
        </label>
        <span className="text-xs text-muted-foreground">
          {value.length}/{max}
        </span>
      </div>
      {hint ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}

      <div
        role="tablist"
        aria-label="Where the photograph comes from"
        className="mt-2 flex gap-1 rounded-lg bg-muted/60 p-1 dark:bg-white/5"
      >
        {SOURCES.map(({ key, label: text, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={source === key}
            onClick={() => setSource(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
              source === key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5" />
            {text}
          </button>
        ))}
      </div>

      <div className="mt-2">
        {source === "upload" && (
          <>
            <input
              ref={inputRef}
              id={`${fieldId}-file`}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={uploading || atLimit}
              onChange={(event) => void handleFiles(event.target.files)}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading || atLimit}
              className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-4 text-sm text-muted-foreground hover:border-brand-purple disabled:opacity-50 dark:border-white/10"
            >
              {uploading ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                  Uploading…
                </>
              ) : atLimit ? (
                <>The listing already has {max} photographs</>
              ) : (
                <>
                  <Upload aria-hidden="true" className="h-4 w-4" />
                  Choose photographs from this device
                </>
              )}
            </button>
          </>
        )}

        {source === "gallery" && (
          <div>
            {galleryLoading ? (
              <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Reading the gallery…
              </p>
            ) : gallery.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground dark:border-white/10">
                {emptyGalleryMessage}
              </p>
            ) : (
              <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
                {gallery.map((url) => {
                  const chosen = value.includes(url);
                  return (
                    <button
                      key={url}
                      type="button"
                      aria-pressed={chosen}
                      aria-label={
                        chosen ? "Already added" : "Add this photograph"
                      }
                      disabled={chosen || atLimit}
                      onClick={() => add([url])}
                      className={`relative aspect-square overflow-hidden rounded-md border-2 ${
                        chosen
                          ? "border-primary"
                          : "border-transparent hover:border-brand-purple/60"
                      } disabled:opacity-40`}
                    >
                      <img
                        src={url}
                        alt="Gallery photograph"
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                      {chosen && (
                        <span className="absolute inset-0 flex items-center justify-center bg-primary/40 text-xs font-bold text-primary-foreground">
                          Added
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              onClick={() => void loadGallery()}
              className="mt-2 text-xs text-brand-purple underline-offset-2 hover:underline"
            >
              Refresh gallery
            </button>
          </div>
        )}

        {source === "link" && (
          <div className="flex gap-2">
            <input
              id={`${fieldId}-link`}
              aria-label="Image address"
              type="url"
              inputMode="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addLink();
                }
              }}
              placeholder="https://example.com/photo.jpg"
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm dark:border-white/10"
            />
            <button
              type="button"
              onClick={addLink}
              disabled={atLimit || !link.trim()}
              className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {value.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {value.map((url, index) => (
            <li
              key={`${url}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-lg border border-border dark:border-white/10"
            >
              <img
                src={url}
                alt={`Listing photograph ${index + 1}`}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              {index === 0 && (
                <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  COVER
                </span>
              )}
              <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  aria-label={`Move photograph ${index + 1} earlier`}
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  className="rounded bg-white/90 p-1 text-xs disabled:opacity-30"
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={`Remove photograph ${index + 1}`}
                  onClick={() => remove(index)}
                  className="rounded bg-red-500 p-1 text-primary-foreground"
                >
                  <Trash2 aria-hidden="true" className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Move photograph ${index + 1} later`}
                  onClick={() => move(index, 1)}
                  disabled={index === value.length - 1}
                  className="rounded bg-white/90 p-1 text-xs disabled:opacity-30"
                >
                  →
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
