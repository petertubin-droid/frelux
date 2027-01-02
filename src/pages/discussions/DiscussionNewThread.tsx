/**
 * FRELUX Discussions: start a thread.
 *
 * One account, no second sign-up: a member who is signed in to FRELUXTOOLS posts
 * with the profile they already have. Photos are prepared on the device first,
 * and an account whose email is unconfirmed is told why the photo button is
 * off rather than being left to guess.
 */
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useSeo } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import {
  NewThreadForm,
  type NewThreadFormValues,
} from "@/components/discussions/NewThreadForm";
import { boardPath, threadPath } from "@/lib/discussions-content";
import {
  attachThreadImages,
  createThread,
  listBoards,
  listLocations,
  uploadDiscussionImage,
} from "@/lib/discussions";
import type { DiscussionBoard, DiscussionLocation } from "@/types/discussions";

export default function DiscussionNewThread() {
  const { countrySlug = "nigeria", boardSlug = "" } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [boards, setBoards] = useState<DiscussionBoard[]>([]);
  const [locations, setLocations] = useState<DiscussionLocation[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoWarning, setPhotoWarning] = useState<string | null>(null);

  const countryCode =
    countrySlug === "nigeria" ? "NG" : countrySlug.toUpperCase();

  useEffect(() => {
    let alive = true;
    (async () => {
      const [boardRows, locationRows] = await Promise.all([
        listBoards(countryCode),
        listLocations(countryCode),
      ]);
      if (!alive) return;
      setBoards(boardRows);
      setLocations(locationRows);
    })();
    return () => {
      alive = false;
    };
  }, [countryCode]);

  useSeo({
    title: "Start a discussion | FRELUX Discussions",
    description:
      "Ask about a material price, a site problem or an artisan, with the state and the date so the answer is useful to the next builder.",
    canonicalPath: `${boardPath(countrySlug, boardSlug)}/new`,
    noIndex: true,
  });

  // Posting needs an account; reading does not. Send them to sign in and back.
  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Container className="py-16 text-center">
          <h1 className="text-xl font-semibold text-foreground">
            Sign in to start a thread
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Reading the boards is open to everyone. Posting uses the FRELUX
            account you already have, with the same name and profile.
          </p>
          <Link
            to={`/login/?redirect=${encodeURIComponent(`${boardPath(countrySlug, boardSlug)}/new`)}`}
            className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Sign in
          </Link>
        </Container>
      </div>
    );
  }

  const canAttach = Boolean(user.email_confirmed_at || profile?.phone);

  const submit = async (values: NewThreadFormValues & { boardId: string }) => {
    setSubmitting(true);
    setError(null);
    setPhotoWarning(null);
    const created = await createThread(
      {
        countryCode,
        boardId: values.boardId,
        title: values.title,
        body: values.body,
        locationSlug: values.locationSlug || null,
      },
      user.id,
    );
    if (!created.thread) {
      setSubmitting(false);
      setError(created.error ?? "The thread could not be posted.");
      return;
    }

    if (values.photos.length) {
      const uploaded = [];
      for (const photo of values.photos) {
        const result = await uploadDiscussionImage({
          file: photo,
          userId: user.id,
          threadId: created.thread.id,
        });
        if (result.error) {
          setPhotoWarning(result.error);
          continue;
        }
        uploaded.push({
          path: result.path,
          width: result.width,
          height: result.height,
          byteSize: result.byteSize,
        });
      }
      if (uploaded.length) {
        const attachError = await attachThreadImages(
          created.thread.id,
          user.id,
          uploaded,
        );
        if (attachError) setPhotoWarning(attachError);
      }
    }

    const board = boards.find((entry) => entry.id === values.boardId);
    setSubmitting(false);
    navigate(
      threadPath(countrySlug, board?.slug ?? boardSlug, created.thread.slug),
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        eyebrow="Discussions"
        title="Start a thread"
        subtitle="The more specific the title and the post, the more useful the answers."
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Discussions", path: "/discussions" },
          { label: "Board", path: boardPath(countrySlug, boardSlug) },
          { label: "New thread" },
        ]}
      />
      <Container className="max-w-3xl py-8">
        {boards.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading boards…
          </p>
        ) : (
          <>
            {photoWarning ? (
              <p
                role="status"
                className="mb-4 rounded-lg border border-accent-orange/30 bg-accent-orange/10 px-3 py-2 text-sm text-foreground"
              >
                The thread is posted, but a photo did not upload: {photoWarning}
              </p>
            ) : null}
            <NewThreadForm
              boards={boards}
              locations={locations}
              initialBoardSlug={boardSlug || undefined}
              submitting={submitting}
              error={error}
              canAttach={canAttach}
              onSubmit={(values) => void submit(values)}
            />
          </>
        )}
      </Container>
    </div>
  );
}
