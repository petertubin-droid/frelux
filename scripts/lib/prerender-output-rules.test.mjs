import test from "node:test";
import assert from "node:assert/strict";
import {
  ERROR_BOUNDARY_TITLE,
  auditPages,
  canonicalOf,
  canonicalPath,
  isNoindex,
  pageProblems,
  titleOf,
} from "./prerender-output-rules.mjs";

const page = (path, head = "", body = "") =>
  `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

test("an indexed error page is caught", () => {
  // The exact snippet Google carried for /reinforcement/ and /foundation/.
  const html = page(
    "/reinforcement",
    `<title>${ERROR_BOUNDARY_TITLE} - FRELUXTOOLS</title><link rel="canonical" href="https://freluxtools.com/reinforcement/"><meta name="robots" content="index, follow">`,
  );
  const problems = pageProblems({ path: "/reinforcement", html });
  assert.equal(problems.length, 1);
  assert.match(problems[0].problem, /error boundary/);
});

test("an error boundary rendered as the body is caught", () => {
  const html = page(
    "/foundation",
    `<title>Foundation Cost Calculator</title><link rel="canonical" href="https://freluxtools.com/foundation/">`,
    `<main><h1>Something went wrong</h1></main>`,
  );
  const problems = pageProblems({ path: "/foundation", html });
  assert.equal(problems.length, 1);
  assert.match(problems[0].problem, /rendered as the page/);
});

test("a guide that merely mentions the phrase in prose is not an error page", () => {
  const html = page(
    "/learn/something-went-wrong-on-site",
    `<title>What to do when something went wrong on site</title><link rel="canonical" href="https://freluxtools.com/learn/something-went-wrong-on-site/">`,
    `<h1>What to do when something went wrong on site</h1><p>Something went wrong is a heading you never want to read.</p>`,
  );
  assert.deepEqual(
    pageProblems({ path: "/learn/something-went-wrong-on-site", html }),
    [],
  );
});

test("an indexable deep page that canonicalises to the homepage is caught", () => {
  const html = page(
    "/learn/category/guides",
    `<title>Guides</title><link rel="canonical" href="https://freluxtools.com/"><meta name="robots" content="index, follow">`,
    `<h1>Guides</h1>`,
  );
  const problems = pageProblems({ path: "/learn/category/guides", html });
  assert.equal(problems.length, 1);
  assert.match(problems[0].problem, /soft 404/);
});

test("the homepage itself is allowed to canonicalise to the homepage", () => {
  const html = page(
    "/",
    `<title>FRELUX</title><link rel="canonical" href="https://freluxtools.com/">`,
    `<h1>FRELUX</h1>`,
  );
  assert.deepEqual(pageProblems({ path: "/", html }), []);
});

test("a noindex alias may point its canonical at another page", () => {
  const html = page(
    "/cost-estimator",
    `<title>Paint cost</title><link rel="canonical" href="https://freluxtools.com/"><meta name="robots" content="noindex, follow">`,
    `<h1>Paint cost</h1>`,
  );
  assert.deepEqual(pageProblems({ path: "/cost-estimator", html }), []);
});

test("a page with no title is caught, the homepage excepted", () => {
  assert.equal(
    pageProblems({ path: "/about", html: page("/about", "") }).length,
    1,
  );
});

test("a healthy page has no problems", () => {
  const html = page(
    "/paint-calculator",
    `<title>Paint Calculator: How Much Paint Do I Need?</title><link rel="canonical" href="https://freluxtools.com/paint-calculator/"><meta name="robots" content="index, follow">`,
    `<h1>Paint Calculator</h1>`,
  );
  assert.deepEqual(pageProblems({ path: "/paint-calculator", html }), []);
});

test("auditPages reports every page that fails, and nothing else", () => {
  const pages = [
    {
      path: "/a",
      html: page("/a", `<title>${ERROR_BOUNDARY_TITLE}</title>`),
    },
    {
      path: "/b",
      html: page(
        "/b",
        `<title>B</title><link rel="canonical" href="https://freluxtools.com/">`,
      ),
    },
    {
      path: "/c",
      html: page(
        "/c",
        `<title>C</title><link rel="canonical" href="https://freluxtools.com/c/">`,
      ),
    },
  ];
  const problems = auditPages(pages);
  assert.deepEqual(
    problems.map((p) => p.path),
    ["/a", "/b"],
  );
});

test("helpers read the tags the prerenderer writes", () => {
  const html = page(
    "/x",
    `<title>A &amp; B</title><link rel="canonical" href="https://freluxtools.com/x/"><meta name="robots" content="noindex, follow">`,
  );
  assert.equal(titleOf(html), "A & B");
  assert.equal(canonicalOf(html), "https://freluxtools.com/x/");
  assert.equal(canonicalPath("https://freluxtools.com/x/"), "/x");
  assert.equal(canonicalPath("https://freluxtools.com/"), "/");
  assert.equal(canonicalPath("not a url"), "");
  assert.equal(isNoindex(html), true);
  assert.equal(isNoindex(page("/y", `<title>Y</title>`)), false);
});
