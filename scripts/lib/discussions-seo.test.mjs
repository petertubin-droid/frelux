import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  boardStructuredData,
  renderBoardHtml,
  renderThreadHtml,
  threadIsIndexable,
  threadSeoDescription,
  threadSeoTitle,
  threadStructuredData,
  userTextHtml,
  USER_LINK_REL,
} from "./discussions-seo.mjs";

const thread = {
  id: "t1",
  title: "How much is a bag of cement in Nigeria today? Depot vs retailer prices",
  slug: "how-much-is-a-bag-of-cement-in-nigeria-today",
  body: "Post the state, the depot and the date.\n\nSee https://example.com/list.",
  created_at: "2027-01-02T08:00:00Z",
  last_activity_at: "2027-01-02T09:00:00Z",
  reply_count: 1,
  vote_score: 2,
  is_deleted: false,
  is_locked: false,
  author_name: "FRELUX team",
  location_name: "Lagos",
};
const replies = [{ body: "Paid at the depot in Ikeja.", created_at: "2027-01-02T09:00:00Z", author_name: "Ada" }];

describe("thread search markup", () => {
  const [posting, crumbs] = threadStructuredData({
    siteUrl: "https://freluxtools.com",
    countrySlug: "nigeria",
    boardSlug: "building-material-prices",
    boardName: "Building Material Prices in Nigeria: Cement, Rods, Sand, Blocks",
    thread,
    replies,
  });

  it("is a DiscussionForumPosting with each reply as a dated, authored comment", () => {
    assert.equal(posting["@type"], "DiscussionForumPosting");
    assert.equal(posting.url, "https://freluxtools.com/discussions/nigeria/building-material-prices/how-much-is-a-bag-of-cement-in-nigeria-today");
    assert.equal(posting.author.name, "FRELUX team");
    assert.equal(posting.commentCount, 1);
    assert.deepEqual(posting.comment[0], {
      "@type": "Comment",
      text: "Paid at the depot in Ikeja.",
      datePublished: "2027-01-02T09:00:00Z",
      author: { "@type": "Person", name: "Ada" },
    });
    assert.equal(posting.contentLocation.name, "Lagos, Nigeria");
  });

  it("has a five-step breadcrumb ending at the thread", () => {
    assert.equal(crumbs["@type"], "BreadcrumbList");
    assert.equal(crumbs.itemListElement.length, 5);
    assert.equal(crumbs.itemListElement[4].position, 5);
    assert.equal(crumbs.itemListElement[3].item, "https://freluxtools.com/discussions/nigeria/building-material-prices");
  });

  it("keeps the title searchable and the description within 160 characters", () => {
    assert.ok(threadSeoTitle(thread.title).startsWith(thread.title));
    assert.equal(threadSeoTitle("Short question?"), "Short question? | Nigeria Building Forum | FRELUX");
    const d = threadSeoDescription(thread, "Lagos");
    assert.ok(d.length <= 160, d);
    assert.match(d, /1 answer/);
  });
});

describe("indexing rule", () => {
  it("indexes only an open thread with at least one reply", () => {
    assert.equal(threadIsIndexable(thread), true);
    assert.equal(threadIsIndexable({ ...thread, reply_count: 0 }), false);
    assert.equal(threadIsIndexable({ ...thread, is_locked: true }), false);
    assert.equal(threadIsIndexable({ ...thread, is_deleted: true }), false);
  });
});

describe("crawler HTML", () => {
  it("escapes member text and marks every member link nofollow ugc", () => {
    const html = userTextHtml("<script>x</script> https://spam.example/buy");
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes(`rel="${USER_LINK_REL}"`));
    assert.match(USER_LINK_REL, /nofollow/);
    assert.match(USER_LINK_REL, /ugc/);
  });

  it("serves the question, the answers and the board link", () => {
    const html = renderThreadHtml({
      countrySlug: "nigeria",
      boardSlug: "building-material-prices",
      boardName: "Building Material Prices",
      thread,
      replies,
      toolHref: "/material-price-index",
      toolLabel: "Check the price index for your state",
    });
    assert.ok(html.includes(`<h1>How much is a bag of cement in Nigeria today? Depot vs retailer prices</h1>`));
    assert.ok(html.includes("<h2>1 answer</h2>"));
    assert.ok(html.includes("Paid at the depot in Ikeja."));
    assert.ok(html.includes('href="/material-price-index"'));
  });

  it("lists a board's answered threads as links and in its ItemList", () => {
    const board = { slug: "building-material-prices", name: "Building Material Prices", description: "Prices by state." };
    const html = renderBoardHtml({ countrySlug: "nigeria", board, threads: [{ slug: "a", title: "A?", reply_count: 2 }] });
    assert.ok(html.includes('<a href="/discussions/nigeria/building-material-prices/a">A?</a> · 2 answers'));
    const [page] = boardStructuredData({ siteUrl: "https://freluxtools.com", countrySlug: "nigeria", board, threads: [{ slug: "a", title: "A?" }] });
    assert.equal(page.mainEntity.itemListElement[0].url, "https://freluxtools.com/discussions/nigeria/building-material-prices/a");
  });
});

describe("renamed boards and threads", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20270103090000_discussions_search_focused_boards.sql", import.meta.url), "utf8");
  const redirects = readFileSync(new URL("../../public/_redirects", import.meta.url), "utf8");
  const moves = [...sql.matchAll(/\('(\/discussions\/[^']+)', '(\/discussions\/[^']+)'\)/g)].map((m) => [m[1], m[2]]);

  it("records a move for all 6 boards and 24 threads", () => {
    assert.equal(moves.filter(([from]) => from.split("/").length === 4).length, 6);
    assert.equal(new Set(moves.filter(([from]) => from.split("/").length === 5 && !from.endsWith("/new")).map(([, to]) => to)).size, 24);
  });

  it("gives every old public address a permanent redirect on the host", () => {
    for (const [from, to] of moves) {
      if (from.endsWith("/new")) continue;
      assert.ok(redirects.includes(`${from} ${to}/ 301`), `${from} missing`);
      assert.ok(redirects.includes(`${from}/ ${to}/ 301`), `${from}/ missing`);
    }
  });

  it("uses search-phrased titles that fit the database limit", () => {
    const titles = [...sql.matchAll(/SET title = '((?:[^']|'')+)'/g)].map((m) => m[1]);
    assert.equal(titles.length, 24);
    for (const t of titles) assert.ok(t.length >= 8 && t.length <= 160, t);
    assert.ok(titles.some((t) => /how much is a bag of cement in nigeria/i.test(t)));
  });
});

describe("homepage forum block for crawlers", async () => {
  const { renderHomeDiscussionsHtml } = await import("./discussions-seo.mjs");
  it("links answered threads and the forum, and is empty with none", () => {
    const html = renderHomeDiscussionsHtml({
      countrySlug: "nigeria",
      threads: [{ board_slug: "building-material-prices", thread_slug: "a", title: "Cement <today>?" }],
    });
    assert.ok(html.includes('<a href="/discussions/nigeria/building-material-prices/a">Cement &lt;today&gt;?</a>'));
    assert.ok(html.includes('href="/discussions/nigeria"'));
    assert.equal(renderHomeDiscussionsHtml({ countrySlug: "nigeria", threads: [] }), "");
  });
});
