import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageSquare } from "lucide-react";

import Container from "@/components/ui/Container";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import { trendingThreads } from "@/lib/discussions";
import { threadPath } from "@/lib/discussions-content";

/** Countries whose forum is open, by market code, with the hub's slug. */
const LIVE_FORUMS: Record<string, { slug: string; name: string }> = {
  NG: { slug: "nigeria", name: "Nigerian" },
};

const SHOWN = 4;

type Trending = Awaited<ReturnType<typeof trendingThreads>>[number];

/**
 * The forum's most active answered threads, for visitors in a country whose
 * forum is open. Only threads with at least one reply are shown, so the
 * homepage never sends a visitor to an unanswered question. When the forum has
 * nothing answered yet, or cannot be reached, the section is left out rather
 * than filled with placeholders.
 *
 * The threads are fetched when the section nears the screen, so the forum
 * query never competes with the hero for the first paint.
 */
export default function DiscussionsStrip() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const forum = LIVE_FORUMS[String(marketCode ?? "").toUpperCase()] ?? null;
  const code = String(marketCode ?? "").toUpperCase();

  const ref = useRef<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  const [threads, setThreads] = useState<Trending[] | null>(null);

  useEffect(() => {
    if (!forum || near) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [forum, near]);

  useEffect(() => {
    if (!forum || !near) return;
    let alive = true;
    setThreads(null);
    trendingThreads(code, SHOWN)
      .then((rows) => {
        if (alive) setThreads(rows.filter((row) => row.reply_count >= 1).slice(0, SHOWN));
      })
      .catch(() => {
        if (alive) setThreads([]);
      });
    return () => {
      alive = false;
    };
  }, [forum, near, code]);

  if (!forum) return null;
  if (threads && threads.length === 0) return null;

  const hub = `/discussions/${forum.slug}`;

  return (
    <section
      ref={ref}
      aria-labelledby="home-discussions-heading"
      data-testid="home-discussions"
      className="py-12 sm:py-14"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {t("From the builders' forum")}
            </p>
            <h2
              id="home-discussions-heading"
              className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl"
            >
              {t(`What ${forum.name} builders are asking`)}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Prices, site problems and real costs, answered by people building now.")}
            </p>
          </div>
          <Link
            to={hub}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            {t("Ask a question")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        {threads === null ? (
          <ul
            aria-hidden="true"
            data-testid="home-discussions-loading"
            className="mt-6 grid gap-3 sm:grid-cols-2"
          >
            {Array.from({ length: SHOWN }, (_, index) => (
              <li
                key={index}
                className="h-[104px] animate-pulse rounded-xl border border-border bg-muted/40"
              />
            ))}
          </ul>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {threads.map((thread) => (
              <li key={thread.id}>
                <Link
                  to={threadPath(forum.slug, thread.board_slug, thread.slug)}
                  data-testid="home-discussion"
                  className="flex h-full flex-col rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground line-clamp-1">
                    {thread.board_name}
                  </span>
                  <span className="mt-1 font-semibold leading-snug text-foreground line-clamp-2">
                    {thread.title}
                  </span>
                  <span className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-muted-foreground">
                    <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                    {thread.reply_count === 1
                      ? t("1 answer")
                      : `${thread.reply_count} ${t("answers")}`}
                    {thread.location_name ? ` · ${thread.location_name}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}
