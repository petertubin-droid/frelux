/**
 * FRELUX Discussions: one thread.
 *
 * Public to read, including to a crawler. The robots meta comes from the same
 * rule the sitemap uses (threadRobotsMeta), so a thread with no reply is
 * noindex here and absent from the sitemap at the same moment. A signed-in
 * member can reply, vote and report; nobody can edit a counter.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowBigDown,
  ArrowBigUp,
  Loader2,
  Lock,
  MessageSquare,
} from "lucide-react";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/shadcn/button";
import { Textarea } from "@/components/ui/shadcn/textarea";
import { useSeo, SITE_URL } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import {
  AuthorChip,
  DiscussionBody,
  LocationChip,
  ToolPromptCard,
} from "@/components/discussions/DiscussionUI";
import {
  boardPath,
  discussionExcerpt,
  relativeTime,
  threadPath,
  threadRobotsMeta,
  validateReplyInput,
} from "@/lib/discussions-content";
import {
  createReply,
  discussionAttachmentUrl,
  getThreadBySlug,
  listReplies,
  registerThreadView,
  reportTarget,
  voteOnTarget,
} from "@/lib/discussions";
import type {
  DiscussionReplyWithAuthor,
  DiscussionThreadWithAuthor,
} from "@/types/discussions";

export default function DiscussionThread() {
  const {
    countrySlug = "nigeria",
    boardSlug = "",
    threadSlug = "",
  } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [thread, setThread] = useState<DiscussionThreadWithAuthor | null>(null);
  const [replies, setReplies] = useState<DiscussionReplyWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [voted, setVoted] = useState<1 | -1 | 0>(0);
  const viewCounted = useRef(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const row = await getThreadBySlug(countrySlug, boardSlug, threadSlug);
      if (!alive) return;
      setThread(row);
      if (row) {
        const replyRows = await listReplies(row.id);
        if (!alive) return;
        setReplies(replyRows);
        if (!viewCounted.current) {
          viewCounted.current = true;
          void registerThreadView(row.id);
        }
      }
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [countrySlug, boardSlug, threadSlug]);

  const tool = useMemo(
    () =>
      thread?.board?.tool_slug && thread.board.tool_label
        ? { href: thread.board.tool_slug, label: thread.board.tool_label }
        : null,
    [thread],
  );

  useSeo(
    thread
      ? {
          title: `${thread.title} | FRELUX Discussions`,
          description: discussionExcerpt(thread.body, 155),
          canonicalPath: threadPath(countrySlug, boardSlug, thread.slug),
          ogType: "article",
          noIndex: threadRobotsMeta(thread).startsWith("noindex"),
          structuredData: {
            "@context": "https://schema.org",
            "@type": "DiscussionForumPosting",
            headline: thread.title,
            text: discussionExcerpt(thread.body, 300),
            url: `${SITE_URL}${threadPath(countrySlug, boardSlug, thread.slug)}`,
            datePublished: thread.created_at,
            dateModified: thread.last_activity_at,
            author: {
              "@type": "Person",
              name: thread.author?.full_name ?? "FRELUX member",
            },
            interactionStatistic: [
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/CommentAction",
                userInteractionCount: thread.reply_count,
              },
            ],
            isPartOf: {
              "@type": "DiscussionForum",
              name: thread.board?.name ?? "FRELUX Discussions",
              url: `${SITE_URL}${boardPath(countrySlug, boardSlug)}`,
            },
          },
        }
      : null,
  );

  const submitReply = async () => {
    if (!thread || !user) return;
    const errors = validateReplyInput({ body });
    if (errors.length) {
      setError(errors[0]);
      return;
    }
    setPosting(true);
    setError(null);
    const result = await createReply(thread.id, body, user.id);
    setPosting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setBody("");
    setNotice("Your reply is posted.");
    const [row, replyRows] = await Promise.all([
      getThreadBySlug(countrySlug, boardSlug, thread.slug),
      listReplies(thread.id),
    ]);
    setThread(row);
    setReplies(replyRows);
  };

  const vote = async (value: 1 | -1) => {
    if (!thread || !user) {
      navigate(
        `/login/?redirect=${encodeURIComponent(threadPath(countrySlug, boardSlug, threadSlug))}`,
      );
      return;
    }
    const previous = voted;
    setVoted(previous === value ? 0 : value);
    const failure = await voteOnTarget({
      targetType: "thread",
      targetId: thread.id,
      userId: user.id,
      value,
      previous,
    });
    if (failure) {
      setVoted(previous);
      setError(failure);
      return;
    }
    setThread({
      ...thread,
      vote_score:
        thread.vote_score - previous + (previous === value ? 0 : value),
    });
  };

  const report = async () => {
    if (!thread || !user) return;
    const reason = window.prompt("What is wrong with this thread?");
    if (!reason) return;
    const failure = await reportTarget({
      targetType: "thread",
      targetId: thread.id,
      reporterId: user.id,
      reason,
    });
    setNotice(failure ?? "Thanks. A moderator will look at it.");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading thread…
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="min-h-screen bg-background">
        <Container className="py-16 text-center">
          <h1 className="text-xl font-semibold text-foreground">
            That thread is not here
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            It may have been removed, or the address may be wrong.
          </p>
          <Link
            to={boardPath(countrySlug, boardSlug)}
            className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
          >
            Back to the board
          </Link>
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        eyebrow={thread.board?.name ?? "Discussions"}
        title={thread.title}
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Discussions", path: "/discussions" },
          {
            label: thread.board?.name ?? "Board",
            path: boardPath(countrySlug, boardSlug),
          },
          { label: thread.title },
        ]}
      />
      <Container className="py-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article>
            <div className="flex flex-wrap items-center gap-3">
              <AuthorChip
                author={thread.author}
                at={thread.created_at}
                size="md"
              />
              <LocationChip name={thread.location_name} />
              {thread.is_locked ? (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Locked
                </span>
              ) : null}
            </div>

            <DiscussionBody body={thread.body} className="mt-4" />

            {thread.cover_path ? (
              <img
                src={discussionAttachmentUrl(thread.cover_path) ?? ""}
                alt={`Photo attached to: ${thread.title}`}
                className="mt-4 w-full rounded-xl border border-border object-cover"
                loading="lazy"
              />
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-4 border-y border-border py-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void vote(1)}
                  aria-pressed={voted === 1}
                  aria-label="This was useful"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-accent-green"
                >
                  <ArrowBigUp className="h-5 w-5" aria-hidden="true" />
                </button>
                <span
                  data-testid="thread-score"
                  className="min-w-6 text-center text-sm font-semibold text-foreground"
                >
                  {thread.vote_score}
                </span>
                <button
                  type="button"
                  onClick={() => void vote(-1)}
                  aria-pressed={voted === -1}
                  aria-label="This was not useful"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <ArrowBigDown className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                {thread.reply_count}{" "}
                {thread.reply_count === 1 ? "reply" : "replies"}
              </span>
              <span className="text-xs text-muted-foreground">
                {thread.view_count} views
              </span>
              <button
                type="button"
                onClick={() => void report()}
                className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Report
              </button>
            </div>

            <section aria-labelledby="replies-heading" className="mt-8">
              <h2
                id="replies-heading"
                className="text-lg font-semibold text-foreground"
              >
                Replies
              </h2>
              {replies.length === 0 ? (
                <p
                  data-testid="no-replies"
                  className="mt-2 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  No replies yet. This thread stays out of search results until
                  someone answers it. If you know the answer, you are the one
                  who makes it useful.
                </p>
              ) : (
                <ul className="mt-3 space-y-5">
                  {replies.map((reply) => (
                    <li
                      key={reply.id}
                      data-testid="reply"
                      className="border-b border-border pb-4 last:border-0"
                    >
                      <AuthorChip author={reply.author} at={reply.created_at} />
                      <DiscussionBody
                        body={reply.body}
                        className="mt-2 text-[15px]"
                      />
                      {reply.vote_score !== 0 ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {reply.vote_score} found this useful
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="reply-heading" className="mt-8">
              <h2
                id="reply-heading"
                className="text-lg font-semibold text-foreground"
              >
                Add your answer
              </h2>
              {user ? (
                thread.is_locked ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    A moderator locked this thread, so replies are closed.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    <label htmlFor="reply-body" className="sr-only">
                      Your reply
                    </label>
                    <Textarea
                      id="reply-body"
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
                      rows={5}
                      placeholder="Say what you know: the price you paid, the market, the date, or how the problem was fixed."
                    />
                    {error ? (
                      <p role="alert" className="text-sm text-destructive">
                        {error}
                      </p>
                    ) : null}
                    {notice ? (
                      <p role="status" className="text-sm text-accent-green">
                        {notice}
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      onClick={() => void submitReply()}
                      disabled={posting}
                    >
                      {posting ? (
                        <Loader2
                          className="mr-2 h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : null}
                      Post reply
                    </Button>
                  </div>
                )
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  <Link
                    to={`/login/?redirect=${encodeURIComponent(threadPath(countrySlug, boardSlug, thread.slug))}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    Sign in
                  </Link>{" "}
                  to reply. Reading stays open to everyone.
                </p>
              )}
            </section>
          </article>

          <aside className="space-y-6">
            <ToolPromptCard tool={tool} locationName={thread.location_name} />
            <section className="text-sm text-muted-foreground">
              <h2 className="text-base font-semibold text-foreground">
                About this thread
              </h2>
              <dl className="mt-2 space-y-1">
                <div className="flex justify-between gap-2">
                  <dt>Board</dt>
                  <dd className="text-foreground">
                    {thread.board?.name ?? "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Started</dt>
                  <dd className="text-foreground">
                    {relativeTime(thread.created_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Last activity</dt>
                  <dd className="text-foreground">
                    {relativeTime(thread.last_activity_at)}
                  </dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>
      </Container>
    </div>
  );
}
