#!/usr/bin/env node
/**
 * Fails the build when a prerendered page is a crash or a homepage shell.
 *
 * Google indexed /reinforcement/ and /foundation/ titled "Something went wrong
 * - FRELUXTOOLS" after a build captured the error boundary in the static HTML,
 * and the site's own sitemap has carried a page whose HTML canonicalised to the
 * homepage. Neither shows up in a type check, a unit test or a deploy log that
 * prints exit codes, so the build reads what it actually wrote.
 *
 * Usage: node scripts/verify-prerender-output.mjs [--max-report=20]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { auditPages } from "./lib/prerender-output-rules.mjs";
import { isThinPage, thinPageReason } from "./lib/thin-pages.mjs";

const distDir = "dist";
const maxReport = Number(
  (process.argv.find((a) => a.startsWith("--max-report=")) ?? "").split(
    "=",
  )[1] || 20,
);

/** Every prerendered page in dist, as the path the host serves it at. */
function collectPages(dir, prefix = "") {
  const pages = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return pages;
  }
  for (const name of entries.sort()) {
    if (name.startsWith("_") || name === "assets") continue;
    const full = join(dir, name);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }
    if (isDir) {
      pages.push(...collectPages(full, `${prefix}/${name}`));
    } else if (name === "index.html") {
      pages.push({
        path: prefix === "" ? "/" : prefix,
        file: relative(distDir, full),
      });
    }
  }
  return pages;
}

const found = collectPages(distDir);
if (found.length === 0) {
  console.log("  ⚠️  prerender output: dist/ has no pages to check");
  process.exit(0);
}

const pages = found.map((page) => ({
  path: page.path,
  html: readFileSync(join(distDir, page.file), "utf8"),
}));
const problems = auditPages(pages);

// A page on the thin list must say noindex in its own HTML, not only in the
// header: the file is what a crawler reads first, and the header is a second
// lock on the same door. A page that drifts out of the rule fails here.
for (const page of pages) {
  if (!isThinPage(page.path)) continue;
  const robots = page.html.match(
    /<meta\s+name="robots"\s+content="([^"]*)"/i,
  );
  if (!robots || !/noindex/i.test(robots[1])) {
    problems.push({
      path: page.path,
      problem: `on the thin list (${thinPageReason(page.path)}) but its HTML says "${robots ? robots[1] : "no robots meta"}"`,
    });
  }
}

if (problems.length === 0) {
  console.log(
    `  ✅ prerender output: ${pages.length} page(s) carry a real title, no error boundary, no homepage shell`,
  );
  process.exit(0);
}

console.error(
  `\n  ❌ prerender output: ${problems.length} problem(s) across ${new Set(problems.map((p) => p.path)).size} page(s)\n`,
);
for (const problem of problems.slice(0, maxReport)) {
  console.error(`     ${problem.path}: ${problem.problem}`);
}
if (problems.length > maxReport) {
  console.error(`     ... and ${problems.length - maxReport} more`);
}
console.error(
  "\n  A page that renders the error boundary or the homepage shell is not a page.\n" +
    "  Fix the route, or mark it noindex with a canonical to the page that answers\n" +
    "  the question, before this build ships.\n",
);
process.exit(1);
