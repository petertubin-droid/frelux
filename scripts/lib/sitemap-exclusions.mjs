/**
 * Which URLs must never be advertised in sitemap.xml, read from the same files
 * the host serves them with.
 *
 * Search Console reports three kinds of sitemap entry as errors or exclusions:
 * a URL that redirects ("Page with redirect"), a URL whose response carries a
 * noindex ("Excluded by 'noindex' tag" / "Submitted URL marked noindex"), and a
 * locale clone of an English page. The prerender manifest only knows the robots
 * meta written into each file. The host adds a second layer on top of that:
 * netlify.toml and public/_redirects send 301s, and netlify.toml [[headers]]
 * and public/_headers add X-Robots-Tag, which outranks the page's own meta.
 * Production on 2026-12-28 listed 152 URLs answering X-Robots-Tag: noindex and
 * 2 URLs answering 301, because the generator never read those files.
 *
 * Pure functions over file text so they can be tested without a build.
 */

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/** "/a/b/" and "/a/b" are one page; "/" stays "/". */
export function normalizePath(path) {
  const clean = String(path).split(/[?#]/)[0].replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

/**
 * A Netlify path pattern as a RegExp over normalized paths. Netlify matches
 * rules regardless of a trailing slash, `/x/*` also matches `/x` itself, and
 * `:name` is one path segment.
 */
export function patternToRegExp(pattern) {
  let p = normalizePath(pattern);
  let tail = "";
  if (p.endsWith("/*")) {
    p = p.slice(0, -2);
    tail = "(?:/.*)?";
  } else if (p === "*" || p === "/*") {
    return /^\/.*$/;
  }
  const body = p
    .split("/")
    .map((seg) =>
      seg.startsWith(":")
        ? "[^/]+"
        : seg
            .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\*/g, ".*"),
    )
    .join("/");
  return new RegExp(`^${body || ""}${tail}$`);
}

/** Split netlify.toml into its [[redirects]] / [[headers]] tables. */
function tomlTables(text, name) {
  const tables = [];
  let current = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (line.startsWith("#")) continue;
    if (/^\[\[[^\]]+\]\]$/.test(line) || /^\[[^\]]+\]$/.test(line)) {
      if (current) tables.push(current);
      current =
        line === `[[${name}]]` ? { lines: [] } : null;
      // Sub-tables such as [headers.values] or [redirects.conditions] belong
      // to the table above them.
      if (!current && tables.length && /^\[[a-z]+\.[a-z]+\]$/i.test(line)) {
        const prev = tables.pop();
        if (line.startsWith(`[${name}.`)) {
          current = prev;
          current.lines.push(line);
        } else tables.push(prev);
      }
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) tables.push(current);
  return tables;
}

const tomlValue = (lines, key) => {
  for (const l of lines) {
    const m = new RegExp(`^"?${key}"?\\s*=\\s*(.+)$`, "i").exec(l);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return undefined;
};

/**
 * Every redirect that sends a visitor somewhere else with a 3xx, from
 * netlify.toml and public/_redirects. Rewrites (200), proxies, conditional
 * rules (country, language, role) and slash-only normalisations are skipped:
 * none of them moves a crawler off the URL it asked for.
 */
export function redirectRules(netlifyToml = "", redirectsFile = "") {
  const rules = [];
  const push = (from, to, status, conditional) => {
    if (!from || !to || conditional) return;
    if (!REDIRECT_STATUSES.has(status)) return;
    if (/^https?:/i.test(from)) return;
    const target = normalizePath(to.replace(/:splat|\*/g, ""));
    if (target === normalizePath(from.replace(/\/\*$/, ""))) return;
    rules.push({ from, to, status, re: patternToRegExp(from) });
  };
  for (const t of tomlTables(netlifyToml, "redirects")) {
    const status = Number(tomlValue(t.lines, "status") ?? 301);
    // A rule that only fires for a query string (?page=2) or a condition
    // (country, language, role) leaves the bare URL alone.
    const conditional = t.lines.some(
      (l) =>
        /^\[redirects\.(conditions|query)\]/i.test(l) ||
        /^(conditions|query)\s*=/.test(l),
    );
    push(tomlValue(t.lines, "from"), tomlValue(t.lines, "to"), status, conditional);
  }
  for (const raw of String(redirectsFile).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    // _redirects syntax: from [query=:params] to [status[!]] [Condition=x].
    // Query matches and conditions are key=value tokens; either one means
    // the rule does not fire for the bare URL.
    const from = parts[0];
    let i = 1;
    let conditional = false;
    while (i < parts.length && /=/.test(parts[i])) {
      conditional = true;
      i++;
    }
    const to = parts[i];
    const rest = parts.slice(i + 1);
    const statusPart = rest.find((p) => /^\d{3}!?$/.test(p));
    const status = statusPart ? Number(statusPart.replace("!", "")) : 301;
    if (rest.some((p) => /=/.test(p))) conditional = true;
    push(from, to, status, conditional);
  }
  return rules;
}

/**
 * Path patterns the host answers with X-Robots-Tag noindex, from netlify.toml
 * [[headers]] and public/_headers. A `! X-Robots-Tag` unset line is ignored on
 * purpose: Netlify does not support unsetting a header, and production still
 * sent noindex on /es/learn/* despite one.
 */
export function noindexHeaderPatterns(netlifyToml = "", headersFile = "") {
  const patterns = [];
  for (const t of tomlTables(netlifyToml, "headers")) {
    const forPath = tomlValue(t.lines, "for");
    const xr = tomlValue(t.lines, "X-Robots-Tag");
    if (forPath && xr && /noindex/i.test(xr)) patterns.push(forPath);
  }
  let current = null;
  for (const raw of String(headersFile).split(/\r?\n/)) {
    if (/^\s*#/.test(raw) || !raw.trim()) continue;
    if (/^\S/.test(raw)) {
      current = raw.trim();
      continue;
    }
    const m = /^\s+X-Robots-Tag\s*:\s*(.+)$/i.exec(raw);
    if (current && m && /noindex/i.test(m[1])) patterns.push(current);
  }
  return [...new Set(patterns)].map((p) => ({ pattern: p, re: patternToRegExp(p) }));
}

/** First rule that matches the path, or undefined. */
export const matchingRule = (rules, path) => {
  const p = normalizePath(path);
  return rules.find((r) => r.re.test(p));
};

/** Locale-prefixed paths are listed only for locales cleared for the index. */
export function isAllowedLocalePath(path, localePrefixes, indexableLocales) {
  const first = normalizePath(path).split("/")[1] ?? "";
  if (!localePrefixes.includes(first)) return true;
  return indexableLocales.includes(first);
}

/**
 * Split candidate paths into the ones a sitemap may list and the ones it may
 * not, with the reason for each drop, so the build log and the tests can name
 * every excluded URL.
 */
export function partitionSitemapPaths(paths, opts) {
  const {
    redirects = [],
    noindex = [],
    localePrefixes = [],
    indexableLocales = [],
  } = opts;
  const keep = [];
  const dropped = [];
  for (const path of paths) {
    if (!isAllowedLocalePath(path, localePrefixes, indexableLocales)) {
      dropped.push({ path, reason: "locale" });
      continue;
    }
    const r = matchingRule(redirects, path);
    if (r) {
      dropped.push({ path, reason: "redirect", rule: r.from });
      continue;
    }
    const n = matchingRule(noindex, path);
    if (n) {
      dropped.push({ path, reason: "noindex-header", rule: n.pattern });
      continue;
    }
    keep.push(path);
  }
  return { keep, dropped };
}
