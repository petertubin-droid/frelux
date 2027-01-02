/**
 * FRELUX Discussions: one board.
 *
 * The list is text-first on purpose: a member on a 3G phone should see ten
 * threads without waiting for images. A board with no threads is noindex and
 * says so, which is the same rule the thin-page policy applies to every other
 * empty surface on the site.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Loader2, Search } from "lucide-react";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useSeo, SITE_URL } from "@/lib/seo";
import {
  EmptyBoard,
  ThreadRow,
  ToolPromptCard,
} from "@/components/discussions/DiscussionUI";
import { boardPath, boardToolLink } from "@/lib/discussions-content";
import {
  getBoardOverview,
  listLocations,
  listThreads,
  resolveDiscussionRedirect,
  type BoardOverviewRow,
} from "@/lib/discussions";
import type {
  DiscussionLocation,
  DiscussionSort,
  DiscussionThreadWithAuthor,
} from "@/types/discussions";
import {
  boardSeoTitle,
  boardStructuredData,
} from "../../../scripts/lib/discussions-seo.mjs";

const SORTS: Array<{ key: DiscussionSort; label: string }> = [
  { key: "latest", label: "Latest" },
  { key: "top", label: "Most useful" },
  { key: "unanswered", label: "Unanswered" },
];

export default function DiscussionBoard() {
  const { countrySlug = "nigeria", boardSlug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const sort = (params.get("sort") as DiscussionSort) || "latest";
  const locationFilter = params.get("state") || "";
  const search = params.get("q") || "";

  const [board, setBoard] = useState<BoardOverviewRow | null>(null);
  const [threads, setThreads] = useState<DiscussionThreadWithAuthor[]>([]);
  const [total, setTotal] = useState(0);
  const [locations, setLocations] = useState<DiscussionLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchDraft, setSearchDraft] = useState(search);
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    (async () => {
      const [overview, locationRows] = await Promise.all([
        getBoardOverview(
          countrySlug === "nigeria" ? "NG" : countrySlug.toUpperCase(),
        ),
        listLocations(
          countrySlug === "nigeria" ? "NG" : countrySlug.toUpperCase(),
        ),
      ]);
      if (!alive) return;
      const found = overview.find((row) => row.slug === boardSlug) ?? null;
      if (!found && overview.length > 0) {
        // A renamed board: follow the recorded move, keeping any filters.
        const moved = await resolveDiscussionRedirect(
          boardPath(countrySlug, boardSlug),
        );
        if (!alive) return;
        if (moved) {
          const query = window.location.search;
          navigate(`${moved}${query}`, { replace: true });
          return;
        }
      }
      setBoard(found);
      setLocations(locationRows);
    })();
    return () => {
      alive = false;
    };
  }, [countrySlug, boardSlug, navigate]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const result = await listThreads({
        countryCode:
          countrySlug === "nigeria" ? "NG" : countrySlug.toUpperCase(),
        boardSlug,
        locationSlug: locationFilter || null,
        search: search || null,
        sort,
        pageSize: 30,
      });
      if (!alive) return;
      setThreads(result.threads);
      setTotal(result.total);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [countrySlug, boardSlug, locationFilter, search, sort]);

  const tool = useMemo(() => boardToolLink(board), [board]);
  const locationName =
    locations.find((l) => l.slug === locationFilter)?.name ?? null;
  const isEmpty =
    !loading && threads.length === 0 && !search && !locationFilter;

  useSeo({
    title: board ? boardSeoTitle(board.name) : "Board | FRELUX Forum",
    description: board
      ? board.description.slice(0, 300)
      : "Building discussions on FRELUX.",
    canonicalPath: boardPath(countrySlug, boardSlug),
    ogType: "website",
    // An empty board is thin content: it stays crawlable but asks not to be
    // ranked until it has something to say.
    noIndex: Boolean(board && board.thread_count === 0),
    structuredDataArray: board
      ? boardStructuredData({
          siteUrl: SITE_URL,
          countrySlug,
          board,
          threads: threads.filter((t) => t.reply_count >= 1),
        })
      : undefined,
  });

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        eyebrow="Discussions"
        title={board?.name ?? "Board"}
        subtitle={board?.description}
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Discussions", path: "/discussions" },
          { label: board?.name ?? "Board" },
        ]}
        actions={
          <Link
            to={`${boardPath(countrySlug, boardSlug)}/new`}
            className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            New thread
          </Link>
        }
      />
      <Container className="py-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div
                role="tablist"
                aria-label="Sort threads"
                className="flex gap-1"
              >
                {SORTS.map((entry) => (
                  <button
                    key={entry.key}
                    role="tab"
                    aria-selected={sort === entry.key}
                    onClick={() =>
                      setParam("sort", entry.key === "latest" ? "" : entry.key)
                    }
                    className={
                      sort === entry.key
                        ? "rounded-lg bg-muted px-3 py-1.5 text-sm font-semibold text-foreground"
                        : "rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
                    }
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="board-location-filter">
                  Filter by state
                </label>
                <select
                  id="board-location-filter"
                  value={locationFilter}
                  onChange={(event) => setParam("state", event.target.value)}
                  className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
                >
                  <option value="">All states</option>
                  {locations.map((location) => (
                    <option key={location.slug} value={location.slug}>
                      {location.name}
                    </option>
                  ))}
                </select>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setParam("q", searchDraft.trim());
                  }}
                  className="flex items-center gap-1"
                >
                  <label className="sr-only" htmlFor="board-search">
                    Search this board
                  </label>
                  <input
                    id="board-search"
                    value={searchDraft}
                    onChange={(event) => setSearchDraft(event.target.value)}
                    placeholder="Search this board"
                    className="w-40 rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
                  />
                  <button
                    type="submit"
                    aria-label="Search"
                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading threads…
              </div>
            ) : threads.length === 0 ? (
              isEmpty ? (
                <div className="pt-6">
                  <EmptyBoard
                    boardName={board?.name ?? "this board"}
                    countrySlug={countrySlug}
                    boardSlug={boardSlug}
                  />
                </div>
              ) : (
                <div
                  data-testid="no-results"
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  Nothing matches {search ? `“${search}”` : "that filter"}
                  {locationName ? ` in ${locationName}` : ""}.{" "}
                  <button
                    type="button"
                    onClick={() =>
                      setParams(new URLSearchParams(), { replace: true })
                    }
                    className="font-semibold text-primary hover:underline"
                  >
                    Clear the filters
                  </button>
                </div>
              )
            ) : (
              <>
                <p
                  className="pt-3 text-xs text-muted-foreground"
                  data-testid="thread-total"
                >
                  {total} {total === 1 ? "thread" : "threads"}
                  {locationName ? ` in ${locationName}` : ""}
                </p>
                <ul className="mt-1">
                  {threads.map((thread) => (
                    <ThreadRow
                      key={thread.id}
                      countrySlug={countrySlug}
                      boardSlug={boardSlug}
                      thread={thread}
                    />
                  ))}
                </ul>
              </>
            )}
          </section>

          <aside className="space-y-6">
            <ToolPromptCard tool={tool} locationName={locationName} />
            <section className="text-sm text-muted-foreground">
              <h2 className="text-base font-semibold text-foreground">
                Posting here
              </h2>
              <ul className="mt-2 space-y-2">
                <li>
                  Name the state and the date: a price without them is a rumour.
                </li>
                <li>
                  A thread with no reply stays out of search results until
                  someone answers.
                </li>
                <li>
                  Verified engineers and suppliers carry a badge beside their
                  name.
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </Container>
    </div>
  );
}
