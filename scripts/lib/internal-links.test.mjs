import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  normalizePath,
  parseNetlifyAliases,
  parseRouterAliases,
  resolveAliases,
} from "./route-aliases.mjs";

/**
 * Internal links must land on the page that is allowed to be indexed.
 *
 * /cost-estimator and /painting-estimator render the paint calculator and
 * canonicalise to /paint-calculator/. The shared link table used them as
 * targets, so every related-calculator block on the site offered four links,
 * two of which pointed at a page Google is told to ignore. The link credit and
 * the reader both went to the wrong URL.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..");

const aliasMap = (() => {
  const app = readFileSync(join(repoRoot, "src", "App.tsx"), "utf8");
  const toml = readFileSync(join(repoRoot, "netlify.toml"), "utf8");
  return resolveAliases(
    new Map([...parseNetlifyAliases(toml), ...parseRouterAliases(app)]),
  );
})();

/** The shared link table every related-tools block reads. */
const calcLinks = (() => {
  const src = readFileSync(
    join(repoRoot, "src", "components", "seo", "SeoSections.tsx"),
    "utf8",
  );
  const start = src.indexOf("const CALC_LINKS = {");
  assert.ok(start > 0, "CALC_LINKS must exist");
  const block = src.slice(start, src.indexOf("export { CALC_LINKS };", start));
  return [...block.matchAll(/path:\s*"([^"]+)"/g)].map((m) => m[1]);
})();

test("the alias map is real, so this test can fail", () => {
  assert.ok(aliasMap.size > 0, "no aliases parsed: the guard would be vacuous");
  assert.equal(aliasMap.get("/cost-estimator"), "/paint-calculator");
  assert.equal(aliasMap.get("/painting-estimator"), "/paint-calculator");
});

test("no shared link target is a route alias", () => {
  assert.ok(calcLinks.length >= 10, "the link table must be found");
  const offenders = calcLinks.filter((href) => {
    const path = normalizePath(href);
    return path ? aliasMap.has(path) : false;
  });
  assert.deepEqual(
    offenders,
    [],
    `these link targets redirect elsewhere: ${offenders.join(", ")}`,
  );
});

test("every shared link target is a site-relative path", () => {
  for (const href of calcLinks) {
    assert.ok(href.startsWith("/"), `${href} must be site-relative`);
    assert.ok(
      !/^https?:/i.test(href),
      `${href} must not be absolute, so the canonical host is used`,
    );
  }
});
