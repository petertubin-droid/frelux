/**
 * Sitemap lastmod: a date only when FRELUX actually knows it.
 *
 * Google uses <lastmod> only while it stays "consistently and verifiably
 * accurate". Two things broke that here: the fingerprint covered the whole
 * HTML, so one header or footer edit re-dated every page, and CI builds cannot
 * commit the manifest, so a changed page was re-dated on every deploy.
 */
import { createHash } from "crypto";

/** Fingerprint format. Records without it predate the content-only hash. */
export const FINGERPRINT_VERSION = 2;

/**
 * Hash of the words a page carries, not of its frame: <head>, scripts,
 * styles, the shared header, nav and footer and hashed asset names are left
 * out, so a site-wide chrome change does not claim every page changed.
 */
export function pageContentFingerprint(html) {
  const normalized = String(html)
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(header|nav|footer)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/(?:src|href|srcset)="[^"]*"/g, "")
    .replace(/-[A-Za-z0-9_]{8}\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|webp|avif|svg)/g, "-HASH")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha1").update(normalized).digest("hex").slice(0, 16);
}

/**
 * Decide one URL's lastmod and the record to persist.
 *
 * - A stated date (an article's published or updated date) wins.
 * - Unchanged content keeps its recorded date.
 * - A record from the old whole-page hash keeps its date and is re-keyed: the
 *   hash format changing is not the page changing.
 * - Changed or never-seen content is dated today where the manifest can be
 *   committed (a local build), and left undated (null) in CI, where "today"
 *   would be repeated on every deploy.
 *
 * @param {{ stated?: string | null, previous?: { lastmod?: string, hash?: string, v?: number } | null, fingerprint: string, today: string, canPersist: boolean }} input
 */
export function decideLastmod({ stated, previous, fingerprint, today, canPersist }) {
  if (stated) {
    const lastmod = String(stated).slice(0, 10);
    return {
      lastmod,
      record: { lastmod, hash: fingerprint ?? previous?.hash ?? null, v: FINGERPRINT_VERSION },
    };
  }
  if (!fingerprint) {
    const lastmod = previous?.lastmod ?? null;
    return { lastmod, record: previous ?? { lastmod, hash: null, v: FINGERPRINT_VERSION } };
  }
  if (previous && previous.v === FINGERPRINT_VERSION && previous.hash === fingerprint) {
    return { lastmod: previous.lastmod, record: previous };
  }
  if (previous && previous.v !== FINGERPRINT_VERSION && previous.lastmod) {
    return {
      lastmod: previous.lastmod,
      record: { lastmod: previous.lastmod, hash: fingerprint, v: FINGERPRINT_VERSION },
    };
  }
  if (canPersist) {
    return { lastmod: today, record: { lastmod: today, hash: fingerprint, v: FINGERPRINT_VERSION } };
  }
  return {
    lastmod: previous?.lastmod && previous.hash === fingerprint ? previous.lastmod : null,
    record: previous ?? { lastmod: null, hash: fingerprint, v: FINGERPRINT_VERSION },
  };
}
