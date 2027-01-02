/**
 * FRELUX Discussions: the composer for a new thread.
 *
 * Two things are deliberate here. The title box carries hints from
 * titleQualityHints() rather than a hard rule, because Phase 3's "write it the
 * way people search" is guidance, not a gate. And photos are compressed on the
 * device before upload, so a phone photo does not become a 4 MB page.
 */
import { useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Textarea } from "@/components/ui/shadcn/textarea";
import {
  titleQualityHints,
  validateThreadInput,
  THREAD_BODY_MAX,
  THREAD_TITLE_MAX,
} from "@/lib/discussions-content";
import { isSupportedDiscussionImage } from "@/lib/discussions-images";
import type { DiscussionBoard, DiscussionLocation } from "@/types/discussions";

export interface NewThreadFormValues {
  title: string;
  body: string;
  locationSlug: string;
  photos: File[];
}

export function NewThreadForm({
  boards,
  locations,
  initialBoardSlug,
  submitting,
  error,
  onSubmit,
  canAttach,
}: {
  boards: DiscussionBoard[];
  locations: DiscussionLocation[];
  initialBoardSlug?: string;
  submitting: boolean;
  error: string | null;
  canAttach: boolean;
  onSubmit: (values: NewThreadFormValues & { boardId: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [boardSlug, setBoardSlug] = useState(
    initialBoardSlug ?? boards[0]?.slug ?? "",
  );
  const [locationSlug, setLocationSlug] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [touched, setTouched] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const errors = useMemo(
    () => validateThreadInput({ title, body }),
    [title, body],
  );
  const hints = useMemo(() => titleQualityHints(title), [title]);
  const boardId = boards.find((b) => b.slug === boardSlug)?.id ?? "";

  const addPhotos = (files: FileList | null) => {
    if (!files?.length) return;
    setPhotoError(null);
    const accepted: File[] = [];
    for (const file of Array.from(files)) {
      const check = isSupportedDiscussionImage(file);
      if (!check.ok) {
        setPhotoError(check.error);
        continue;
      }
      accepted.push(file);
    }
    setPhotos((current) => [...current, ...accepted].slice(0, 4));
  };

  return (
    <form
      data-testid="new-thread-form"
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (errors.length || !boardId) return;
        onSubmit({ title, body, locationSlug, photos, boardId });
      }}
    >
      <div>
        <label
          htmlFor="thread-title"
          className="block text-sm font-semibold text-foreground"
        >
          Title
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Write it the way you would search for it: the material, the stage, the
          place.
        </p>
        <Input
          id="thread-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={THREAD_TITLE_MAX}
          placeholder="How much is a trip of sharp sand in Owerri right now?"
          className="mt-2"
          aria-describedby="thread-title-hints"
          required
        />
        <div
          id="thread-title-hints"
          className="mt-1 space-y-1"
          aria-live="polite"
        >
          {hints.map((hint) => (
            <p key={hint} className="text-xs text-accent-orange">
              {hint}
            </p>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="thread-board"
            className="block text-sm font-semibold text-foreground"
          >
            Board
          </label>
          <select
            id="thread-board"
            value={boardSlug}
            onChange={(event) => setBoardSlug(event.target.value)}
            className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
            required
          >
            {boards.map((board) => (
              <option key={board.id} value={board.slug}>
                {board.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="thread-location"
            className="block text-sm font-semibold text-foreground"
          >
            State or city
          </label>
          <select
            id="thread-location"
            value={locationSlug}
            onChange={(event) => setLocationSlug(event.target.value)}
            className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">Not specific to a state</option>
            {locations.map((location) => (
              <option key={location.slug} value={location.slug}>
                {location.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="thread-body"
          className="block text-sm font-semibold text-foreground"
        >
          What happened, or what you need to know
        </label>
        <Textarea
          id="thread-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={THREAD_BODY_MAX}
          rows={9}
          className="mt-2"
          placeholder="Give the detail someone needs to answer: the quantity, the price you saw, the market, the date, and what you have already tried."
          required
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {body.length} / {THREAD_BODY_MAX} characters
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInput.current?.click()}
            disabled={!canAttach || photos.length >= 4}
          >
            <ImagePlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add photos
          </Button>
          <span className="text-xs text-muted-foreground">
            {canAttach
              ? "Up to 4 photos. Each is resized on your phone before upload."
              : "Verify your email to add photos or links."}
          </span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(event) => addPhotos(event.target.files)}
          data-testid="thread-photo-input"
        />
        {photoError ? (
          <p className="mt-1 text-xs text-destructive">{photoError}</p>
        ) : null}
        {photos.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <li
                key={`${photo.name}-${index}`}
                className="flex items-center gap-2 rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground"
              >
                {photo.name}
                <button
                  type="button"
                  onClick={() =>
                    setPhotos((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                  aria-label={`Remove ${photo.name}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {touched && errors.length ? (
        <ul data-testid="thread-errors" className="space-y-1" role="alert">
          {errors.map((message) => (
            <li key={message} className="text-sm text-destructive">
              {message}
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={submitting || !boardId}>
          {submitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Post thread
        </Button>
        <p className="text-xs text-muted-foreground">
          Anyone can read this, including search engines. Only members can
          reply.
        </p>
      </div>
    </form>
  );
}
