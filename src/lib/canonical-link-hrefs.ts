/**
 * In-app links point at the address the site actually serves.
 *
 * Search visibility (2026-12-31): every public page is served at its
 * trailing-slash address and the slash-less form answers with a 301. The
 * prerender already writes slashed links (scripts/lib/internal-link-repair.mjs),
 * but once the app mounts, React Router renders `<a href="/learn/x">` from the
 * `to` props across ~235 components. Google renders the page, reads those
 * hrefs, and keeps finding the redirecting address: Search Console held 142
 * guides under both forms, splitting their impressions.
 *
 * Rewriting each component's `to` prop would touch hundreds of files, so this
 * watches the document and rewrites the `href` attribute of internal anchors
 * instead. Navigation is unaffected: React Router's Link navigates from its own
 * `to` prop, never from the DOM attribute, and the router matches both forms.
 *
 * Left exactly as written: files (a dot in the last segment), the homepage,
 * already-slashed paths, other sites, protocol-relative, mailto/tel and hash
 * links, server endpoints, and anchors marked `data-keep-href`.
 */

const SITE_ORIGIN_RE = /^https:\/\/(?:www\.)?freluxtools\.com(?=\/|$)/i;
const SERVER_PATH_RE = /^\/(?:api|functions|\.netlify|auth\/v1|rest\/v1|storage\/v1)(?:\/|$)/i;

export function canonicalAppHref(href: string | null | undefined): string | null | undefined {
  if (typeof href !== "string" || href === "") return href;
  let origin = "";
  let rest = href;
  const m = SITE_ORIGIN_RE.exec(href);
  if (m) {
    origin = m[0];
    rest = href.slice(m[0].length) || "/";
  }
  if (!rest.startsWith("/") || rest.startsWith("//")) return href;
  const cut = rest.search(/[#?]/);
  const path = cut === -1 ? rest : rest.slice(0, cut);
  const tail = cut === -1 ? "" : rest.slice(cut);
  if (path === "/" || path.endsWith("/")) return href;
  if (SERVER_PATH_RE.test(path)) return href;
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last.includes(".")) return href;
  return `${origin}${path}/${tail}`;
}

function fixAnchor(a: Element): void {
  if (a.tagName !== "A" || a.hasAttribute("data-keep-href")) return;
  const href = a.getAttribute("href");
  const next = canonicalAppHref(href);
  if (typeof next === "string" && next !== href) a.setAttribute("href", next);
}

function fixTree(node: Node): void {
  if (node.nodeType !== 1) return;
  const el = node as Element;
  fixAnchor(el);
  el.querySelectorAll?.("a[href]").forEach(fixAnchor);
}

/** Rewrites existing anchors under `root` and keeps new or changed ones right.
 *  Returns a function that stops watching. */
export function installCanonicalLinkHrefs(root: Element | Document = document): () => void {
  if (typeof MutationObserver === "undefined") return () => {};
  const start = root.nodeType === 9 ? (root as Document).documentElement : (root as Element);
  if (!start) return () => {};
  fixTree(start);
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes") fixAnchor(r.target as Element);
      else r.addedNodes.forEach(fixTree);
    }
  });
  observer.observe(start, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["href"],
  });
  return () => observer.disconnect();
}
