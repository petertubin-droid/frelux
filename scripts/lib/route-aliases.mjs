/**
 * Route aliases: URLs that exist only to send a visitor to another page.
 *
 * Two places define them. The SPA router has <Route path element={<Navigate
 * to>}> entries, and netlify.toml has forced 301 rules that answer the same
 * paths at the edge before the SPA shell is served. Both feed the prerender
 * (so an alias page is marked noindex with a canonical to its target) and the
 * sitemap (which must list only the targets, never a URL that redirects).
 */
import { readFileSync } from "node:fs";

export const normalizePath = (p) => {
  const s = String(p || "").trim().replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0];
  if (!s.startsWith("/")) return null;
  return s.length > 1 ? s.replace(/\/+$/, "") : "/";
};

/** Navigate-only routes in App.tsx, including multi-line JSX. */
export function parseRouterAliases(appSrc) {
  const out = new Map();
  const re = /<Route\s+path="([^"]+)"\s+element=\{\s*<Navigate\s+to=(?:"([^"]+)"|\{`([^`$]+)`\})[^>]*\/>\s*\}\s*\/>/g;
  for (const m of appSrc.matchAll(re)) {
    const from = normalizePath(m[1]);
    const to = normalizePath(m[2] ?? m[3]);
    if (!from || !to || from.includes(":") || from.includes("*") || from === to) continue;
    out.set(from, to);
  }
  return out;
}

/** Same-site 301/302 rules from netlify.toml (`force` or not), no wildcards. */
export function parseNetlifyAliases(tomlSrc) {
  const out = new Map();
  for (const block of tomlSrc.split(/\[\[redirects\]\]/).slice(1)) {
    const from = /^\s*from\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const to = /^\s*to\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const status = Number(/^\s*status\s*=\s*(\d+)/m.exec(block)?.[1] ?? 301);
    if (!from || !to || status < 300 || status >= 400) continue;
    if (/[*:]/.test(from) || /^https?:/i.test(from)) continue;
    if (/^https?:/i.test(to) && !/freluxtools\.com/i.test(to)) continue;
    if (/[*:]/.test(to.replace(/^https?:\/\//, ""))) continue;
    const f = normalizePath(from);
    const t = normalizePath(to);
    if (f && t && f !== t) out.set(f, t);
  }
  return out;
}

/** Follow alias chains to their final target. Loops resolve to null. */
export function resolveAliases(map) {
  const resolved = new Map();
  for (const start of map.keys()) {
    const seen = new Set([start]);
    let cur = map.get(start);
    while (map.has(cur)) {
      if (seen.has(cur)) {
        cur = null;
        break;
      }
      seen.add(cur);
      cur = map.get(cur);
    }
    resolved.set(start, cur);
  }
  return resolved;
}

export function loadRouteAliases({ appPath = "src/App.tsx", netlifyPath = "netlify.toml" } = {}) {
  const read = (p) => {
    try {
      return readFileSync(p, "utf8");
    } catch {
      return "";
    }
  };
  // The edge answers first, so its rules win where both define a path.
  const merged = new Map([...parseRouterAliases(read(appPath)), ...parseNetlifyAliases(read(netlifyPath))]);
  return resolveAliases(merged);
}

/**
 * Fit a meta description to `limit` characters: keep whole sentences when they
 * fit, otherwise cut at a word boundary and add an ellipsis. Never mid-word.
 */
export function clampDescription(text, limit = 160) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (s.length <= limit) return s;
  const sentences = s.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  let out = "";
  for (const sentence of sentences) {
    const next = (out + sentence).trim();
    if (next.length > limit) break;
    out = next + " ";
  }
  out = out.trim();
  if (out.length >= Math.min(110, limit * 0.6)) return out;
  const cut = s.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, "")}…`;
}
