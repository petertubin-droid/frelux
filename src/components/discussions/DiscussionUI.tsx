/**
 * FRELUX Discussions: presentational pieces.
 *
 * The forum reads like Nairaland and looks like FRELUX: text first, one accent
 * per state, no card inside a card. Everything here is a pure function of its
 * props so the pages stay about data and the browser tests can find the same
 * test ids the unit tests use.
 */
import { Link } from "react-router-dom";
import {
  MapPin,
  MessageSquare,
  ShieldCheck,
  Store,
  Wrench,
  Pin,
  Lock,
} from "lucide-react";
import {
  badgeLabel,
  boardPath,
  discussionExcerpt,
  extractLinks,
  relativeTime,
  threadPath,
  USER_LINK_REL,
} from "@/lib/discussions-content";
import type { DiscussionAuthor, DiscussionCountry } from "@/types/discussions";

export function BadgePill({ badge }: { badge: string | null | undefined }) {
  const label = badgeLabel(badge);
  if (!label) return null;
  const Icon = badge === "verified_supplier" ? Store : ShieldCheck;
  return (
    <span
      data-testid="author-badge"
      className="inline-flex items-center gap-1 rounded-full border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 text-[11px] font-medium text-accent-green"
      title={`${label}: verified on FRELUX`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function AuthorChip({
  author,
  at,
  size = "sm",
}: {
  author: DiscussionAuthor | null;
  at?: string;
  size?: "sm" | "md";
}) {
  if (!author) return null;
  const name = author.full_name?.trim() || "FRELUX member";
  const href = author.pro_slug
    ? `/pro-connect/${author.pro_slug}`
    : author.supplier_slug
      ? `/marketplace/supplier/${author.supplier_slug}`
      : null;
  const avatar = author.avatar_url ? (
    <img
      src={author.avatar_url}
      alt=""
      aria-hidden="true"
      className={
        size === "md"
          ? "h-9 w-9 rounded-full object-cover"
          : "h-6 w-6 rounded-full object-cover"
      }
      loading="lazy"
    />
  ) : (
    <span
      aria-hidden="true"
      className={
        size === "md"
          ? "flex h-9 w-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
          : "flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
      }
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {avatar}
      {href ? (
        <Link to={href} className="font-medium text-foreground hover:underline">
          {name}
        </Link>
      ) : (
        <span className="font-medium text-foreground">{name}</span>
      )}
      <BadgePill badge={author.badge} />
      {at ? <time dateTime={at}>{relativeTime(at)}</time> : null}
    </span>
  );
}

/**
 * A body rendered as text with its links made safe.
 *
 * The body is user text, so it is never injected as HTML: newlines become
 * paragraphs and every URL becomes an anchor carrying rel="nofollow ugc
 * noopener noreferrer". A javascript: URL is not turned into a link at all.
 */
export function DiscussionBody({
  body,
  className = "",
}: {
  body: string;
  className?: string;
}) {
  const paragraphs = String(body ?? "").split(/\n{2,}/);
  return (
    <div
      data-testid="discussion-body"
      className={`space-y-3 text-[15px] leading-relaxed text-foreground ${className}`}
    >
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="whitespace-pre-line break-words">
          {renderWithLinks(paragraph)}
        </p>
      ))}
    </div>
  );
}

function renderWithLinks(text: string) {
  const links = extractLinks(text);
  if (!links.length) return text;
  const parts: Array<string | JSX.Element> = [];
  let rest = text;
  let key = 0;
  for (const link of links) {
    const at = rest.indexOf(link.text);
    if (at === -1) continue;
    if (at > 0) parts.push(rest.slice(0, at));
    parts.push(
      <a
        key={`l${key++}`}
        href={link.href}
        rel={USER_LINK_REL}
        target="_blank"
        className="break-all text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
      >
        {link.text}
      </a>,
    );
    rest = rest.slice(at + link.text.length);
  }
  if (rest) parts.push(rest);
  return parts;
}

export function LocationChip({ name }: { name: string | null | undefined }) {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      <MapPin className="h-3 w-3" aria-hidden="true" />
      {name}
    </span>
  );
}

export function CountrySelector({
  countries,
  activeSlug,
}: {
  countries: DiscussionCountry[];
  activeSlug?: string;
}) {
  if (!countries.length) return null;
  return (
    <nav
      aria-label="Discussion countries"
      className="flex flex-wrap items-center gap-2"
    >
      {countries.map((country) =>
        country.status === "live" ? (
          <Link
            key={country.code}
            to={boardPath(country.slug, "")}
            data-testid={`country-${country.code}`}
            aria-current={activeSlug === country.slug ? "page" : undefined}
            className={
              activeSlug === country.slug
                ? "rounded-full bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
                : "rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
            }
          >
            {country.name}
          </Link>
        ) : (
          <span
            key={country.code}
            data-testid={`country-${country.code}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1.5 text-sm text-muted-foreground"
            title={`${country.name} boards are coming soon`}
          >
            {country.name}
            <span className="text-[10px] uppercase tracking-wide">soon</span>
          </span>
        ),
      )}
    </nav>
  );
}

export interface BoardCardProps {
  countrySlug: string;
  board: {
    slug: string;
    name: string;
    description: string;
    thread_count: number;
    reply_count: number;
    last_activity_at: string | null;
    latest_thread_title: string | null;
    latest_thread_slug: string | null;
  };
}

export function BoardCard({ countrySlug, board }: BoardCardProps) {
  return (
    <article
      data-testid={`board-${board.slug}`}
      className="group flex flex-col gap-2 border-b border-border py-5 last:border-0 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-foreground">
          <Link
            to={boardPath(countrySlug, board.slug)}
            className="hover:underline"
          >
            {board.name}
          </Link>
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {board.description}
        </p>
        {board.latest_thread_title && board.latest_thread_slug ? (
          <p className="mt-2 truncate text-xs text-muted-foreground">
            Latest:{" "}
            <Link
              to={threadPath(countrySlug, board.slug, board.latest_thread_slug)}
              className="font-medium text-foreground hover:underline"
            >
              {board.latest_thread_title}
            </Link>
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            No threads yet. Be the first to post a price or a question here.
          </p>
        )}
      </div>
      <dl className="flex shrink-0 items-center gap-4 text-xs text-muted-foreground sm:flex-col sm:items-end sm:gap-1">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Threads</dt>
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <dd data-testid="board-thread-count">{board.thread_count}</dd>
        </div>
        <div>
          <dt className="sr-only">Replies</dt>
          <dd>
            {board.reply_count} {board.reply_count === 1 ? "reply" : "replies"}
          </dd>
        </div>
        {board.last_activity_at ? (
          <div>
            <dt className="sr-only">Last activity</dt>
            <dd>{relativeTime(board.last_activity_at)}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}

export interface ThreadRowProps {
  countrySlug: string;
  thread: {
    slug: string;
    title: string;
    body: string;
    reply_count: number;
    vote_score: number;
    is_pinned: boolean;
    is_locked: boolean;
    last_activity_at: string;
    location_name?: string | null;
    author: DiscussionAuthor | null;
  };
  boardSlug: string;
}

export function ThreadRow({ countrySlug, boardSlug, thread }: ThreadRowProps) {
  return (
    <li
      data-testid="thread-row"
      className="flex gap-3 border-b border-border py-4 last:border-0"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {thread.is_pinned ? (
            <Pin
              className="h-3.5 w-3.5 text-accent-orange"
              aria-label="Pinned"
            />
          ) : null}
          {thread.is_locked ? (
            <Lock
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-label="Locked"
            />
          ) : null}
          <Link
            to={threadPath(countrySlug, boardSlug, thread.slug)}
            className="text-[15px] font-semibold text-foreground hover:underline"
          >
            {thread.title}
          </Link>
          <LocationChip name={thread.location_name} />
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
          {discussionExcerpt(thread.body, 150)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <AuthorChip author={thread.author} at={thread.last_activity_at} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
        <span
          data-testid="thread-reply-count"
          className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 font-semibold text-foreground"
        >
          <MessageSquare className="h-3 w-3" aria-hidden="true" />
          {thread.reply_count}
        </span>
        {thread.vote_score !== 0 ? (
          <span>
            {thread.vote_score > 0
              ? `+${thread.vote_score}`
              : thread.vote_score}
          </span>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The calculator prompt inside a board or thread.
 *
 * Phase 2 asks for a subtle link from a discussion to the tool that answers the
 * number question. It is a suggestion beside the thread, never a claim about
 * what the thread says.
 */
export function ToolPromptCard({
  tool,
  locationName,
}: {
  tool: { href: string; label: string } | null;
  locationName?: string | null;
}) {
  if (!tool) return null;
  return (
    <aside
      data-testid="tool-prompt"
      className="rounded-xl border border-border bg-muted/40 p-4"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Wrench className="h-4 w-4 text-primary" aria-hidden="true" />
        Need the numbers?
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {locationName
          ? `Prices and quantities for ${locationName} are in the calculator. It shows its working.`
          : "The calculator shows its working, so you can check the quantity before you buy."}
      </p>
      <Link
        to={tool.href}
        className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        {tool.label}
      </Link>
    </aside>
  );
}

/** What a board looks like before anyone has posted. */
export function EmptyBoard({
  boardName,
  countrySlug,
  boardSlug,
}: {
  boardName: string;
  countrySlug: string;
  boardSlug: string;
}) {
  return (
    <div
      data-testid="empty-board"
      className="rounded-xl border border-dashed border-border px-6 py-12 text-center"
    >
      <MessageSquare
        className="mx-auto h-8 w-8 text-muted-foreground"
        aria-hidden="true"
      />
      <h3 className="mt-3 text-base font-semibold text-foreground">
        No threads in {boardName} yet
      </h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        A price you saw this week, a problem on site, a stage you finished: the
        first post is what makes the board useful to the next person.
      </p>
      <Link
        to={`${boardPath(countrySlug, boardSlug)}/new`}
        className="mt-4 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Start the first thread
      </Link>
    </div>
  );
}
