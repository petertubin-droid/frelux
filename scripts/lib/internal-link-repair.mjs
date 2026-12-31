import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Search visibility (2026-12-31): every prerendered route is served at its
// trailing-slash address, and the slash-less form answers with a 301. Search
// Console showed Google holding both forms of the same guide (for example
// /learn/what-is-mineral-stone-paint and .../what-is-mineral-stone-paint/),
// splitting impressions, because page bodies linked the slash-less form.
// Internal links to a built route therefore point at the address that is
// actually served. Links to files, to routes that were not built, and to
// other sites are left exactly as written; a query or fragment is kept.
const SITE_ORIGIN_RE = /^https:\/\/(?:www\.)?freluxtools\.com(?=\/|$)/i;

export function canonicalHref(href, isBuiltRoute) {
  if (typeof href !== "string" || href === "") return href;
  let origin = "";
  let rest = href;
  const m = SITE_ORIGIN_RE.exec(href);
  if (m) {
    origin = "https://freluxtools.com";
    rest = href.slice(m[0].length) || "/";
  }
  if (!rest.startsWith("/") || rest.startsWith("//")) return href;
  const cut = rest.search(/[#?]/);
  const path = cut === -1 ? rest : rest.slice(0, cut);
  const tail = cut === -1 ? "" : rest.slice(cut);
  if (path === "/" || path.endsWith("/")) return href;
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last.includes(".")) return href; // a file such as /sitemap.xml
  if (!isBuiltRoute(path)) return href;
  return `${origin}${path}/${tail}`;
}

export function canonicaliseAnchorHrefs(html, isBuiltRoute) {
  let changed = 0;
  const out = html.replace(/<a\b[^>]*>/gi, (tag) =>
    tag.replace(/\bhref="([^"]*)"/i, (attr, href) => {
      const next = canonicalHref(href, isBuiltRoute);
      if (next === href) return attr;
      changed++;
      return `href="${next}"`;
    }),
  );
  return { html: out, changed };
}

export function repairInternalLinks(dir, { quiet = false } = {}) {
  const norm = (s) =>
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]/gi, " ")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const routes = new Set();
  const files = new Set();
  const walk = (abs, prefix) => {
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (entry.name === "assets") continue;
      const full = join(abs, entry.name);
      const rel = `${prefix}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else {
        files.add(rel);
        if (entry.name === "index.html") {
          routes.add(prefix === "" ? "/" : prefix);
        }
      }
    }
  };
  walk(dir, "");

  // Anchor text -> route, from the h1 of every learn page.
  const titleIndex = new Map();
  for (const route of routes) {
    if (!route.includes("/learn/")) continue;
    const file = join(dir, `${route}/index.html`);
    if (!existsSync(file)) continue;
    const m = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(readFileSync(file, "utf8"));
    if (!m) continue;
    const key = norm(m[1].replace(/<[^>]+>/g, ""));
    if (key && !titleIndex.has(key)) titleIndex.set(key, route);
  }

  const exists = (target) => {
    const clean = target.replace(/\/$/, "");
    if (routes.has(clean === "" ? "/" : clean)) return true;
    return files.has(target) || files.has(clean);
  };

  // Translated or informal paths that have a real counterpart. Each entry lists
  // candidates in order of preference and the first one that exists wins, so an
  // alias can never point at a page that was not built.
  const aliasCandidates = (target) => {
    const p = target.replace(/\/$/, "");
    if (/^\/(aprender|aprende|aprendiz|aprendiza)\//.test(p))
      return ["/es/learn", "/learn"];
    // A documented app route with an :id placeholder is a pattern, not a page.
    if (p.includes(":")) return ["/construction-tools"];
    if (/^\/calculadora/.test(p) || /^\/estructural/.test(p))
      return ["/construction-tools"];
    if (/^\/estimador/.test(p)) return ["/construction-tools"];
    const table = {
      "/market": ["/global-markets"],
      "/markets": ["/global-markets"],
      "/screed-calculator": ["/screeding-calculator"],
      "/colores": ["/colors"],
      "/quotes": ["/projects", "/construction-tools"],
      "/my-projects": ["/projects", "/construction-tools"],
      "/climate-advisor": ["/construction-tools"],
      "/cost-guides": ["/learn", "/prices"],
    };
    return table[p] ?? [];
  };

  const alias = (target) => {
    for (const candidate of aliasCandidates(target)) {
      if (exists(candidate)) return candidate;
    }
    return null;
  };

  const ancestors = (target) => {
    const parts = target.replace(/\/$/, "").split("/").filter(Boolean);
    for (let i = parts.length - 1; i > 0; i--) {
      const candidate = `/${parts.slice(0, i).join("/")}`;
      if (routes.has(candidate)) return candidate;
    }
    return null;
  };

  const stats = {
    files: 0,
    rewrote: 0,
    byAnchor: 0,
    byAlias: 0,
    byAncestor: 0,
    left: 0,
    slashed: 0,
  };
  const unresolved = new Set();

  const htmlFiles = [];
  const collect = (abs, prefix) => {
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (entry.name === "assets") continue;
      const full = join(abs, entry.name);
      const rel = `${prefix}/${entry.name}`;
      if (entry.isDirectory()) collect(full, rel);
      else if (entry.name === "index.html")
        htmlFiles.push([full, prefix === "" ? "/" : prefix]);
    }
  };
  collect(dir, "");

  for (const [file, page] of htmlFiles) {
    const html = readFileSync(file, "utf8");
    let changed = false;
    const out = html.replace(
      /href="(\/[^"#?]*)"([^>]*)>([\s\S]{0,200}?)<\/a>/g,
      (match, href, attrs, inner) => {
        if (exists(href)) return match;
        const text = norm(inner.replace(/<[^>]+>/g, " "));
        let next = text ? titleIndex.get(text) : null;
        // Two articles can share a heading, so a title match must never point
        // the page at itself; that would turn a broken link into a no-op.
        if (next === page) next = null;
        if (next) stats.byAnchor++;
        if (!next) {
          next = alias(href);
          if (next) stats.byAlias++;
        }
        if (!next) {
          next = ancestors(href);
          if (next) stats.byAncestor++;
        }
        if (!next) {
          unresolved.add(href);
          stats.left++;
          return match;
        }
        stats.rewrote++;
        changed = true;
        return `href="${next}"${attrs}>${inner}</a>`;
      },
    );
    const builtRoute = (path) => routes.has(path);
    const slashed = canonicaliseAnchorHrefs(out, builtRoute);
    if (slashed.changed) {
      stats.slashed += slashed.changed;
      changed = true;
    }
    if (changed) {
      writeFileSync(file, slashed.html);
      stats.files++;
    }
  }

  if (!quiet)
    console.log(
      ` link repair: ${stats.rewrote} links rewritten in ${stats.files} pages ` +
        `(anchor ${stats.byAnchor}, alias ${stats.byAlias}, ancestor ${stats.byAncestor}), ` +
        `${stats.left} unresolved, ${stats.slashed} links pointed at the served trailing-slash address`,
    );
  if (!quiet && unresolved.size) {
    console.log(
      ` unresolved targets: ${[...unresolved].slice(0, 10).join(", ")}`,
    );
  }
  return stats;
}
