/**
 * A prerendered page must be the page, not a crash and not the homepage.
 *
 * Google indexed /reinforcement/ and /foundation/ with the title "Something
 * went wrong - FRELUXTOOLS": a build had captured the error boundary in the
 * static HTML, and the only snippet the site had for two money pages promised a
 * crash. The same failure mode in a quieter form is a page that renders the
 * homepage shell at a deep URL, which Search Console reads as a soft 404.
 *
 * Both are invisible to the type checker, to the unit tests and to a deploy log
 * that only prints exit codes, so they get a gate of their own: the build fails
 * and names the pages.
 *
 * Pure functions over file text so the rules are tested without a build.
 */

/** The heading the error boundary renders. */
export const ERROR_BOUNDARY_TITLE = "Something went wrong";

const decode = (s) =>
  String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

/** The page's <title>, decoded, or "". */
export function titleOf(html) {
  const m = String(html ?? "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decode(m[1]).trim() : "";
}

/** The canonical href a page states, or "". */
export function canonicalOf(html) {
  const m = String(html ?? "").match(
    /<link\s+rel="canonical"\s+href="([^"]*)"/i,
  );
  return m ? m[1].trim() : "";
}

/** Whether the page tells crawlers to stay out. */
export function isNoindex(html) {
  const m = String(html ?? "").match(
    /<meta\s+name="robots"\s+content="([^"]*)"/i,
  );
  return m ? /\bnoindex\b/i.test(m[1]) : false;
}

/** The path of a canonical URL, without host or trailing slash. */
export function canonicalPath(canonical) {
  if (!canonical) return "";
  try {
    const url = new URL(canonical);
    const path = url.pathname.replace(/\/+$/, "");
    return path === "" ? "/" : path;
  } catch {
    return "";
  }
}

/**
 * Problems with one prerendered page.
 *
 * @param {{path: string, html: string}} page  path as served ("/a/b")
 * @returns {{path: string, problem: string}[]}
 */
export function pageProblems(page) {
  const problems = [];
  const path =
    page?.path === "/" ? "/" : String(page?.path ?? "").replace(/\/+$/, "");
  const html = String(page?.html ?? "");
  const title = titleOf(html);

  // The boundary replaces the title, so the phrase opens it ("Something went
  // wrong - FRELUXTOOLS"). A guide titled "What to do when something went
  // wrong on site" is a page about the phrase, not the phrase.
  if (title.toLowerCase().startsWith(ERROR_BOUNDARY_TITLE.toLowerCase())) {
    problems.push({ path, problem: `title is the error boundary: "${title}"` });
  }
  // The boundary's heading, when it rendered inside the body rather than the
  // title. A guide may legitimately quote the phrase, so the heading form is
  // what is matched.
  if (/<h1[^>]*>\s*Something went wrong\s*<\/h1>/i.test(html)) {
    problems.push({ path, problem: "the error boundary rendered as the page" });
  }

  const canonical = canonicalOf(html);
  if (canonical && !isNoindex(html)) {
    const canonPath = canonicalPath(canonical);
    if (canonPath === "/" && path !== "/") {
      problems.push({
        path,
        problem:
          "indexable page canonicalises to the homepage (soft 404 shell)",
      });
    }
  }

  if (!title && path !== "/") {
    problems.push({ path, problem: "no <title>" });
  }
  return problems;
}

/**
 * Every problem across a set of pages.
 * @param {{path: string, html: string}[]} pages
 */
export function auditPages(pages) {
  return (pages ?? []).flatMap((page) => pageProblems(page));
}
