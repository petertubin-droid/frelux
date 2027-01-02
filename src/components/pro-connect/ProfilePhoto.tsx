import { useEffect, useId, useRef, useState } from "react";
import { Camera, UserRound } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import {
  PROFILE_PHOTO_ACCEPT,
  checkProfilePhoto,
  hasProfilePhoto,
  uploadProProfilePhoto,
  type ProfilePhotoProblem,
} from "@/lib/pro-profile-photo";

export function useProfilePhotoMessage() {
  const { t } = useLanguage();
  return (problem: ProfilePhotoProblem | "upload"): string => {
    switch (problem) {
      case "missing":
        return t(
          "A profile photo is required. Add a clear photo of your face or your business logo.",
        );
      case "type":
      case "size":
        return t(
          "Your profile photo must be a JPG, PNG, WebP, AVIF or GIF image under 10 MB.",
        );
      default:
        return t("Your profile photo could not be uploaded. Try again.");
    }
  };
}

/** Local preview of a chosen file, released when it changes. */
function usePreview(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || typeof URL.createObjectURL !== "function") {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL?.(next);
  }, [file]);
  return url;
}

function Avatar({ src, alt }: { src: string | null; alt: string }) {
  return src ? (
    <img
      src={src}
      alt={alt}
      className="h-20 w-20 shrink-0 rounded-full border border-border object-cover dark:border-white/10"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-border bg-muted text-muted-foreground dark:border-white/10"
    >
      <UserRound className="h-9 w-9" />
    </span>
  );
}

/**
 * Registration: choose the (compulsory) photo. Uploading happens when the
 * step is saved, because the storage folder belongs to the profile.
 */
export function ProfilePhotoPicker({
  file,
  savedUrl,
  error,
  onFile,
}: {
  file: File | null;
  savedUrl: string | null;
  error: string;
  onFile: (file: File | null) => void;
}) {
  const { t } = useLanguage();
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const preview = usePreview(file);
  const shown =
    preview ??
    (hasProfilePhoto({ profile_image_url: savedUrl }) ? savedUrl : null);
  return (
    <div>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-sm font-medium text-card-foreground dark:text-muted-foreground/60"
      >
        {t("Profile Photo *")}
      </label>
      <div className="flex items-center gap-4">
        <Avatar src={shown} alt={t("Your profile photo")} />
        <div className="min-w-0 flex-1">
          <input
            id={inputId}
            type="file"
            accept={PROFILE_PHOTO_ACCEPT}
            required={!shown}
            aria-required="true"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary-foreground"
          />
          <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
            {t(
              "Required. A clear photo of your face or your business logo helps clients trust and choose you. JPG, PNG, WebP, AVIF or GIF, up to 10 MB. It is shown on your public profile.",
            )}
          </p>
          {error && (
            <p
              id={errorId}
              role="alert"
              className="mt-1.5 text-xs text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Dashboard: see, add or change the photo; uploads straight away. */
export function ProfilePhotoCard({
  profileId,
  photoUrl,
  onUploaded,
}: {
  profileId: string;
  photoUrl: string | null | undefined;
  onUploaded: (url: string) => void;
}) {
  const { t } = useLanguage();
  const message = useProfilePhotoMessage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const has = hasProfilePhoto({ profile_image_url: photoUrl });
  const sectionRef = useRef<HTMLElement>(null);

  // The "add a photo" notice links to #profile-photo.
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.location.hash !== "#profile-photo"
    )
      return;
    sectionRef.current?.scrollIntoView?.({ block: "start" });
  }, []);

  async function handle(file: File | null) {
    if (!file || busy) return;
    setDone(false);
    const problem = checkProfilePhoto(file);
    if (problem) {
      setError(message(problem));
      return;
    }
    setError("");
    setBusy(true);
    try {
      const url = await uploadProProfilePhoto(profileId, file);
      onUploaded(url);
      setDone(true);
    } catch {
      setError(message("upload"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section
      ref={sectionRef}
      id="profile-photo"
      aria-labelledby="profile-photo-heading"
      className={
        has
          ? "mb-8 rounded-xl border border-border bg-card p-5 dark:border-white/5"
          : "mb-8 rounded-xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10"
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar
          src={has ? String(photoUrl) : null}
          alt={t("Your profile photo")}
        />
        <div className="min-w-0 flex-1">
          <h2
            id="profile-photo-heading"
            className="text-base font-semibold text-foreground dark:text-primary-foreground"
          >
            {t("Profile photo")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {has
              ? t("Your photo is on your public profile.")
              : t(
                  "Add a profile photo to get matched with clients. A photo is required: until you add one, your profile is hidden from Google and AI search.",
                )}
          </p>
          {error && (
            <p
              role="alert"
              className="mt-1.5 text-sm text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          )}
          {done && (
            <p
              role="status"
              className="mt-1.5 text-sm text-emerald-700 dark:text-emerald-400"
            >
              {t("Profile photo saved.")}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept={PROFILE_PHOTO_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="profile-photo-input"
            onChange={(e) => void handle(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant={has ? "outline" : "default"}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Camera aria-hidden="true" className="mr-2 h-4 w-4" />
            {busy
              ? t("Uploading…")
              : has
                ? t("Change photo")
                : t("Upload photo")}
          </Button>
        </div>
      </div>
    </section>
  );
}
