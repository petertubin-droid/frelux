// FRELUX Discussions: search markup shared by the React pages and the
// prerenderer, so the HTML a crawler receives and the hydrated page agree on
// the title, the description, the structured data and the indexing rule.
//
// Google reads a forum thread best as DiscussionForumPosting with its replies
// as `comment` entries, each with an author and a date, inside a breadcrumb
// trail Home > Discussions > Country > Board > Thread.

export const USER_LINK_REL = "nofollow ugc noopener noreferrer";
const MAX_COMMENTS = 50;

export const boardPath = (country, board) => `/discussions/${country}/${board}`;
export const threadPath = (country, board, thread) =>
  `/discussions/${country}/${board}/${thread}`;

/** A page may be indexed only when it has at least one reply and is open. */
export function threadIsIndexable(t) {
  return Boolean(t) && !t.is_deleted && !t.is_locked && Number(t.reply_count) >= 1;
}

export function excerpt(body, max = 155) {
  const flat = String(body ?? "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[,.;:]$/, "")}…`;
}

/** "<thread title> | <country> Building Forum | FRELUX" kept under 70 chars where possible. */
export function threadSeoTitle(title, countryName = "Nigeria") {
  const full = `${title} | ${countryName} Building Forum | FRELUX`;
  if (full.length <= 70) return full;
  const short = `${title} | FRELUX`;
  return short;
}

export function boardSeoTitle(boardName) {
  return `${boardName} | FRELUX Forum`;
}

export function threadSeoDescription(thread, locationName) {
  const where = locationName ? ` (${locationName})` : "";
  const answers =
    Number(thread.reply_count) === 1 ? "1 answer" : `${Number(thread.reply_count) || 0} answers`;
  return excerpt(`${excerpt(thread.body, 110)}${where} ${answers} from Nigerian builders on FRELUX.`, 160);
}

const person = (name) => ({ "@type": "Person", name: name || "FRELUX member" });

export function breadcrumbList(siteUrl, items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}

/**
 * Structured data for one thread: the posting with every reply as a comment,
 * plus its breadcrumb trail.
 */
export function threadStructuredData({ siteUrl, countrySlug, countryName = "Nigeria", boardSlug, boardName, thread, replies }) {
  const url = `${siteUrl}${threadPath(countrySlug, boardSlug, thread.slug)}`;
  const posting = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "@id": url,
    headline: thread.title,
    text: String(thread.body ?? ""),
    url,
    mainEntityOfPage: url,
    datePublished: thread.created_at,
    dateModified: thread.last_activity_at || thread.created_at,
    author: person(thread.author_name ?? thread.author?.full_name),
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: Number(thread.reply_count) || 0,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: Math.max(0, Number(thread.vote_score) || 0),
      },
    ],
    commentCount: Number(thread.reply_count) || 0,
    comment: (replies ?? []).slice(0, MAX_COMMENTS).map((r) => ({
      "@type": "Comment",
      text: String(r.body ?? ""),
      datePublished: r.created_at,
      author: person(r.author_name ?? r.author?.full_name),
    })),
    isPartOf: {
      "@type": "DiscussionForum",
      name: boardName || "FRELUX Discussions",
      url: `${siteUrl}${boardPath(countrySlug, boardSlug)}`,
    },
  };
  if (thread.location_name) {
    posting.contentLocation = { "@type": "Place", name: `${thread.location_name}, ${countryName}` };
  }
  return [
    posting,
    breadcrumbList(siteUrl, [
      { name: "Home", path: "/" },
      { name: "Discussions", path: "/discussions" },
      { name: countryName, path: `/discussions/${countrySlug}` },
      { name: boardName || "Board", path: boardPath(countrySlug, boardSlug) },
      { name: thread.title, path: threadPath(countrySlug, boardSlug, thread.slug) },
    ]),
  ];
}

/** Structured data for a board: the list of its threads and its breadcrumb. */
export function boardStructuredData({ siteUrl, countrySlug, countryName = "Nigeria", board, threads }) {
  const url = `${siteUrl}${boardPath(countrySlug, board.slug)}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: board.name,
      description: board.description,
      url,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: (threads ?? []).map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${siteUrl}${threadPath(countrySlug, board.slug, t.slug)}`,
          name: t.title,
        })),
      },
    },
    breadcrumbList(siteUrl, [
      { name: "Home", path: "/" },
      { name: "Discussions", path: "/discussions" },
      { name: countryName, path: `/discussions/${countrySlug}` },
      { name: board.name, path: boardPath(countrySlug, board.slug) },
    ]),
  ];
}

// ── Plain HTML for crawlers ────────────────────────────────────────────

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const URL_RE = /\bhttps?:\/\/[^\s<>"')\]]+/gi;

/** User text to HTML: paragraphs, escaped, every link nofollow + ugc. */
export function userTextHtml(body) {
  return String(body ?? "")
    .split(/\n{2,}/)
    .map((para) => {
      let out = "";
      let last = 0;
      for (const m of para.matchAll(URL_RE)) {
        const url = m[0].replace(/[.,;:!?]+$/, "");
        out += esc(para.slice(last, m.index));
        out += `<a href="${esc(url)}" rel="${USER_LINK_REL}">${esc(url)}</a>`;
        last = m.index + url.length;
      }
      out += esc(para.slice(last));
      return `<p>${out.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

export function renderThreadHtml({ countrySlug, boardSlug, boardName, thread, replies, toolHref, toolLabel }) {
  const parts = [
    `<nav aria-label="Breadcrumb"><a href="/discussions">Discussions</a> › <a href="${boardPath(countrySlug, boardSlug)}">${esc(boardName)}</a></nav>`,
    `<article><h1>${esc(thread.title)}</h1>`,
    `<p>Started by ${esc(thread.author_name || "FRELUX member")}${thread.location_name ? ` · ${esc(thread.location_name)}` : ""} · <time datetime="${esc(thread.created_at)}">${esc(String(thread.created_at).slice(0, 10))}</time></p>`,
    userTextHtml(thread.body),
    `</article>`,
    `<h2>${(replies ?? []).length === 1 ? "1 answer" : `${(replies ?? []).length} answers`}</h2>`,
  ];
  for (const r of replies ?? []) {
    parts.push(
      `<article><p><strong>${esc(r.author_name || "FRELUX member")}</strong> · <time datetime="${esc(r.created_at)}">${esc(String(r.created_at).slice(0, 10))}</time></p>${userTextHtml(r.body)}</article>`,
    );
  }
  if (toolHref && toolLabel) parts.push(`<p><a href="${esc(toolHref)}">${esc(toolLabel)}</a></p>`);
  parts.push(`<p><a href="${boardPath(countrySlug, boardSlug)}">More in ${esc(boardName)}</a></p>`);
  return parts.join("\n");
}

export function renderBoardHtml({ countrySlug, board, threads }) {
  const items = (threads ?? [])
    .map(
      (t) =>
        `<li><a href="${threadPath(countrySlug, board.slug, t.slug)}">${esc(t.title)}</a> · ${Number(t.reply_count) === 1 ? "1 answer" : `${Number(t.reply_count) || 0} answers`}</li>`,
    )
    .join("");
  return [
    `<nav aria-label="Breadcrumb"><a href="/discussions">Discussions</a></nav>`,
    `<h1>${esc(board.name)}</h1>`,
    `<p>${esc(board.description)}</p>`,
    items ? `<ul>${items}</ul>` : `<p>No answered threads yet.</p>`,
    board.tool_slug && board.tool_label ? `<p><a href="${esc(board.tool_slug)}">${esc(board.tool_label)}</a></p>` : "",
  ].join("\n");
}

export function renderHubHtml({ countrySlug, countryName = "Nigeria", boards }) {
  return [
    `<h1>${esc(countryName)} Building Forum: FRELUX Discussions</h1>`,
    `<p>Ask and answer questions about building in ${esc(countryName)}: material prices by state, building problems, real project costs, contractor reviews, finishing and land documents. Anyone can read; sign in to post.</p>`,
    `<ul>${(boards ?? [])
      .map((b) => `<li><a href="${boardPath(countrySlug, b.slug)}">${esc(b.name)}</a>: ${esc(b.description)}</li>`)
      .join("")}</ul>`,
  ].join("\n");
}

/** The homepage's forum block for crawlers: answered threads only. */
export function renderHomeDiscussionsHtml({ countrySlug, countryName = "Nigeria", threads }) {
  const list = (threads ?? []).slice(0, 6);
  if (list.length === 0) return "";
  return [
    `<h2>What ${esc(countryName)} builders are asking</h2>`,
    `<ul>${list
      .map((t) => `<li><a href="${threadPath(countrySlug, t.board_slug, t.thread_slug)}">${esc(t.title)}</a></li>`)
      .join("")}</ul>`,
    `<p><a href="/discussions/${esc(countrySlug)}">Ask a question on the ${esc(countryName)} building forum</a></p>`,
  ].join("");
}
