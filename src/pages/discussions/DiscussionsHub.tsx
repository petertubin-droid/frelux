/**
 * FRELUX Discussions: the Nigeria-first hub.
 *
 * Phase 1 of the rollout: one live country, six focused boards, a visible
 * country selector so an international visitor sees Ghana and Kenya are coming
 * rather than missing. Every number on this page comes from the database; when
 * a board has no threads it says so instead of showing a fake one.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2, MessageSquare } from "lucide-react";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useSeo, SITE_URL } from "@/lib/seo";
import {
  BoardCard,
  CountrySelector,
  ToolPromptCard,
} from "@/components/discussions/DiscussionUI";
import { boardPath, relativeTime, threadPath } from "@/lib/discussions-content";
import {
  getBoardOverview,
  listCountries,
  trendingThreads,
  type BoardOverviewRow,
} from "@/lib/discussions";
import type { DiscussionCountry } from "@/types/discussions";

const DEFAULT_COUNTRY = "nigeria";

export default function DiscussionsHub() {
  const { countrySlug } = useParams();
  const slug = countrySlug || DEFAULT_COUNTRY;
  const [countries, setCountries] = useState<DiscussionCountry[]>([]);
  const [boards, setBoards] = useState<BoardOverviewRow[]>([]);
  const [trending, setTrending] = useState<
    Awaited<ReturnType<typeof trendingThreads>>
  >([]);
  const [loading, setLoading] = useState(true);

  const country = useMemo(
    () => countries.find((entry) => entry.slug === slug) ?? null,
    [countries, slug],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const [countryRows, boardRows, trendRows] = await Promise.all([
        listCountries(),
        getBoardOverview(country?.code ?? "NG"),
        trendingThreads(country?.code ?? "NG", 5),
      ]);
      if (!alive) return;
      setCountries(countryRows);
      setBoards(boardRows);
      setTrending(trendRows);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [country?.code]);

  useSeo({
    title: country
      ? `${country.name} Building Forum: Material Prices, Costs, Contractors | FRELUX`
      : "FRELUX Discussions: Builders Talking Prices, Sites and Artisans",
    description: country
      ? `Ask builders in ${country.name}: cement, rod and sand prices by state, the cost of building a house, building problems, contractor reviews, finishing and land documents.`
      : "FRELUX Discussions connects the calculators to the people using them: material prices by state, site troubleshooting, project cost breakdowns and artisan reviews.",
    canonicalPath: countrySlug ? `/discussions/${slug}` : "/discussions",
    ogType: "website",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: country
        ? `${country.name} building discussions`
        : "FRELUX Discussions",
      url: `${SITE_URL}/discussions/${slug}`,
      isPartOf: { "@type": "WebSite", name: "FRELUX", url: SITE_URL },
    },
  });

  const totalThreads = boards.reduce(
    (sum, board) => sum + board.thread_count,
    0,
  );

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        eyebrow="Discussions"
        title={
          country
            ? `${country.name} building discussions`
            : "FRELUX Discussions"
        }
        subtitle="What materials cost this week, what went wrong on site, who did the work well. Read anything without an account; post with one."
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Discussions", path: "/discussions" },
        ]}
      />
      <Container className="py-8">
        <CountrySelector countries={countries} activeSlug={slug} />

        {country && country.status === "coming_soon" ? (
          <div
            data-testid="country-coming-soon"
            className="mt-8 rounded-xl border border-dashed border-border px-6 py-12 text-center"
          >
            <MessageSquare
              className="mx-auto h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-lg font-semibold text-foreground">
              {country.name} boards are not open yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              We open a country when there are moderators and a price book to
              stand behind. Nigeria is live now; {country.name} follows.
            </p>
            <Link
              to="/discussions"
              className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
            >
              Go to the Nigeria boards
            </Link>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading boards…
          </div>
        ) : (
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section aria-labelledby="boards-heading">
              <div className="flex items-baseline justify-between gap-3">
                <h2
                  id="boards-heading"
                  className="text-lg font-semibold text-foreground"
                >
                  Boards
                </h2>
                <p className="text-xs text-muted-foreground">
                  {totalThreads} {totalThreads === 1 ? "thread" : "threads"}{" "}
                  across {boards.length} boards
                </p>
              </div>
              <div className="mt-2">
                {boards.map((board) => (
                  <BoardCard
                    key={board.board_id}
                    countrySlug={slug}
                    board={board}
                  />
                ))}
              </div>
            </section>

            <aside className="space-y-8">
              <section aria-labelledby="trending-heading">
                <h2
                  id="trending-heading"
                  className="text-lg font-semibold text-foreground"
                >
                  Active threads
                </h2>
                {trending.length ? (
                  <ul className="mt-3 space-y-3">
                    {trending.map((thread) => (
                      <li key={thread.id} className="text-sm">
                        <Link
                          to={threadPath(slug, thread.board_slug, thread.slug)}
                          className="font-medium text-foreground hover:underline"
                        >
                          {thread.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {thread.reply_count}{" "}
                          {thread.reply_count === 1 ? "reply" : "replies"}
                          {thread.location_name
                            ? ` · ${thread.location_name}`
                            : ""}{" "}
                          · {relativeTime(thread.last_activity_at)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No answered threads yet. A board is only as useful as its
                    first good post.
                  </p>
                )}
              </section>

              <ToolPromptCard
                tool={{
                  href: "/material-price-index",
                  label: "Check material prices for your state",
                }}
              />

              <section
                aria-labelledby="rules-heading"
                className="text-sm text-muted-foreground"
              >
                <h2
                  id="rules-heading"
                  className="text-base font-semibold text-foreground"
                >
                  How this board works
                </h2>
                <ul className="mt-2 space-y-2">
                  <li>
                    Reading is open to everyone, including search engines.
                  </li>
                  <li>
                    Posting needs a free account; links and photos need a
                    verified email.
                  </li>
                  <li>
                    A new thread stays out of search results until someone
                    answers it, so a spam post cannot earn a ranking.
                  </li>
                  <li>
                    Prices need a place and a date. A price without them is a
                    rumour.
                  </li>
                </ul>
                <Link
                  to={boardPath(slug, "material-prices")}
                  className="mt-3 inline-block font-semibold text-primary hover:underline"
                >
                  Start with material prices
                </Link>
              </section>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
