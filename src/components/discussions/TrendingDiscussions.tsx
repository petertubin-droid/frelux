/**
 * FRELUX Discussions: the dashboard widget.
 *
 * Phase 4 asks for a way for existing calculator users to discover the
 * community without leaving the dashboard. It shows answered threads only
 * (a thread with no reply is not worth promoting) and hides itself entirely
 * when there is nothing to show, rather than holding a slot for an empty box.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessagesSquare } from "lucide-react";
import { relativeTime, threadPath } from "@/lib/discussions-content";
import { trendingThreads } from "@/lib/discussions";

type TrendingThread = Awaited<ReturnType<typeof trendingThreads>>[number];

export default function TrendingDiscussions({
  countryCode = "NG",
}: {
  countryCode?: string;
}) {
  const [threads, setThreads] = useState<TrendingThread[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const rows = await trendingThreads(countryCode, 4);
      if (!alive) return;
      setThreads(rows);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [countryCode]);

  if (!ready || threads.length === 0) return null;

  const countrySlug =
    countryCode === "NG" ? "nigeria" : countryCode.toLowerCase();

  return (
    <section data-testid="trending-discussions" className="animate-fade-in-up">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-foreground dark:text-primary-foreground">
          <MessagesSquare className="h-5 w-5 text-brand-purple" /> Latest
          discussions
        </h2>
        <Link
          to={`/discussions/${countrySlug}`}
          className="text-sm font-semibold text-brand-purple hover:underline"
        >
          All boards
        </Link>
      </div>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {threads.map((thread) => (
          <li key={thread.id} className="px-4 py-3">
            <Link
              to={threadPath(countrySlug, thread.board_slug, thread.slug)}
              className="text-sm font-semibold text-foreground hover:underline"
            >
              {thread.title}
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {thread.board_name}
              {thread.location_name ? ` · ${thread.location_name}` : ""} ·{" "}
              {thread.reply_count}{" "}
              {thread.reply_count === 1 ? "reply" : "replies"} ·{" "}
              {relativeTime(thread.last_activity_at)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
