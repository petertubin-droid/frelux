/**
 * Determines whether a hostname is a staging or deploy preview environment.
 * Production canonical hosts are freluxtools.com and the primary freluxtools.netlify.app host.
 * Only ephemeral deploy previews (deploy-preview-*, branch deploys) and staging subdomains
 * enforce client-side noindex.
 */
import { listingCopyFor } from "../../scripts/lib/listing-copy.mjs";
export function isStagingHostname(hostname?: string): boolean {
  if (!hostname) return false;
  const h = hostname.toLowerCase().split(":")[0];
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h.endsWith(".localhost") ||
    h === "freluxtools.com" ||
    h === "www.freluxtools.com" ||
    h === "freluxtools.netlify.app"
  ) {
    return false;
  }
  // Deploy previews, branch previews, and staging subdomains
  if (
    h.includes("deploy-preview") ||
    h.includes("--") ||
    h.startsWith("staging.") ||
    h.startsWith("dev.") ||
    h.startsWith("test.")
  ) {
    return true;
  }
  return false;
}

import { isLocalePathIndexable } from "@/lib/translation-index";
import { SITE_URL } from "@/lib/site-config";
import { X_HANDLE } from "@/config/social-profiles";
import { normalizeSchemaList } from "../../scripts/lib/site-schema.mjs";
import { useEffect } from "react";
import { localeFromPathname } from "@/lib/i18n";

export interface SeoMeta {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: string;
  twitterSite?: string;
  ogImage?: string;
  ogImageAlt?: string;
  noIndex?: boolean;
  keywords?: string;
  structuredData?: object;
  structuredDataArray?: object[];
  /**
   * Market/locale alternates for the same content (hreflang). Each entry
   * becomes a <link rel="alternate" hreflang="..." href="..."> tag; the set
   * is replaced on every page render so stale tags never accumulate.
   */
  alternates?: { hreflang: string; href: string }[];
}

const DEFAULT_OG_IMAGE = `${SITE_URL}/social-cover.png`;
const HUB_OG_IMAGES: Record<string, { image: string; alt: string }> = {
  "/plan-studio": {
    image: `${SITE_URL}/og/plan-studio.png`,
    alt: "FRELUX Plan Studio: free 2D and 3D floor plan editor with angled rooms and curved walls",
  },
  "/floor-plan-ocr": {
    image: `${SITE_URL}/og/floor-plan-ocr.png`,
    alt: "FRELUX Floor Plan OCR: convert a floor plan photo into an editable drawing in your browser",
  },
  "/boq-generator": {
    image: `${SITE_URL}/og/boq-generator.png`,
    alt: "FRELUX BOQ Generator: measured bills of quantities priced in your local currency",
  },
  "/build-to-roof-estimator": {
    image: `${SITE_URL}/og/build-to-roof-estimator.png`,
    alt: "FRELUX Build-to-Roof Estimator: foundation to roof material quantities and costs",
  },
  "/material-price-index": {
    image: `${SITE_URL}/og/material-price-index.png`,
    alt: "FRELUX Material Price Index: verified construction material prices by market",
  },
  "/colors": {
    image: `${SITE_URL}/og/colors.png`,
    alt: "FRELUX Paint Color Library: browse shades and calculate room paint quantities",
  },
};

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector(
    `meta[${attr}="${key}"]`,
  ) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector(
    `link[rel="${rel}"]`,
  ) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setStructuredData(id: string, data: object) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement("script");
    el.type = "application/ld+json";
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

// The path whose static HTML the visitor received, captured once at load.
const PRERENDERED_PATH =
  typeof window === "undefined"
    ? ""
    : window.location.pathname.replace(/(.)\/$/, "$1");

// The robots value the prerenderer wrote into that static HTML, captured before
// this module can overwrite it. The build decides which pages are held back from
// the index (scripts/lib/thin-pages.mjs, mirrored as an X-Robots-Tag in
// public/_headers); the client must not loosen that decision on the page it
// landed on, or the page argues with its own header. Client-side navigation is
// unaffected: the header is per request, and the decision belongs to the URL the
// crawler asked for.
const PRERENDERED_ROBOTS =
  typeof document === "undefined"
    ? ""
    : (document.querySelector('meta[name="robots"]')?.getAttribute("content") ??
      "");

function removePrerenderedStructuredData() {
  document
    .querySelectorAll(
      'script[type="application/ld+json"][id^="prerender-sd-"], script[type="application/ld+json"]#faq-structured-data',
    )
    .forEach((el) => el.remove());
}

function removeStructuredData(id: string) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

let toolListingCopyPromise: Promise<
  (pathname: string) => { title: string; description: string } | null
> | null = null;
function loadToolListingCopy() {
  toolListingCopyPromise ??= import("@/lib/tool-listing-copy").then(
    (m) => m.toolListingCopyFor,
  );
  return toolListingCopyPromise;
}

/**
 * hreflang annotations must be absolute URLs (Google ignores relative ones).
 * Resolve site-relative hrefs against the site and drop anything that is not
 * an http(s) URL.
 */
function absoluteAlternateHref(href: string | undefined): string | null {
  const raw = (href ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw, `${SITE_URL}/`);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function useSeo(meta: SeoMeta | null) {
  // Pages pass a fresh object literal on every render, so the head was taken
  // apart and written again (alternates removed and re-added, every meta tag
  // set) each time the page redrew, which on Plan Studio was every letter
  // typed (2026-12-25). The head now changes when what it says changes: the
  // tags' content, or the address it is read against (locale and canonical
  // follow the path).
  const seoKey =
    meta === null
      ? null
      : `${typeof window === "undefined" ? "" : window.location.pathname}\n${JSON.stringify(meta)}`;
  useEffect(() => {
    if (!meta) return;
    // Directory, legal, guide and template pages take their listing copy from
    // one shared file that the prerenderer also reads, so the title a crawler
    // sees in the static HTML is the title the hydrated page keeps.
    const pathname = window.location.pathname.replace(/(.)\/$/, "$1");
    const shared = listingCopyFor(pathname);
    const description = shared?.description ?? meta.description;
    const fullTitle = shared ? shared.title : meta.title;
    // Netlify pretty URLs force-redirect /path to /path/ (301), so the
    // canonical URL must use the trailing-slash form to match what is
    // actually served and indexed.
    // A canonical never carries a query string or fragment, and a full URL
    // passed by mistake must not be nested inside the path. Duplicate
    // slashes collapse so "//x" cannot become "https://host//x/".
    let rawCanonicalPath = (meta.canonicalPath ?? "").trim();
    if (/^https?:\/\//i.test(rawCanonicalPath)) {
      try {
        rawCanonicalPath = new URL(rawCanonicalPath).pathname || "/";
      } catch {
        rawCanonicalPath = "";
      }
    }
    rawCanonicalPath = rawCanonicalPath
      .replace(/[?#].*$/, "")
      .replace(/\/{2,}/g, "/");
    const trimmedCanonical = rawCanonicalPath.replace(/\/+$/, "");
    const canonicalPath = !rawCanonicalPath
      ? ""
      : !trimmedCanonical
        ? "/"
        : `${trimmedCanonical.startsWith("/") ? trimmedCanonical : `/${trimmedCanonical}`}/`;
    const canonicalUrl = `${SITE_URL}${canonicalPath}`;
    const seoLocale = localeFromPathname(window.location.pathname);
    const hubOg = HUB_OG_IMAGES[pathname];
    const ogImage = meta.ogImage ?? hubOg?.image ?? DEFAULT_OG_IMAGE;
    const ogImageAlt =
      meta.ogImageAlt ??
      hubOg?.alt ??
      (fullTitle.includes("FRELUX") ? fullTitle : `${fullTitle} | FRELUX`);

    // Primary meta
    document.title = fullTitle;
    setMeta("name", "description", description);
    setMeta("name", "author", "FRELUX");

    // Keywords (remove stale tag when absent on client-side navigation)
    if (meta.keywords) {
      setMeta("name", "keywords", meta.keywords);
    } else {
      document.head.querySelector('meta[name="keywords"]')?.remove();
    }

    // Open Graph
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", meta.ogType ?? "website");
    setMeta("property", "og:url", canonicalUrl);
    setMeta("property", "og:site_name", "FRELUX");
    setMeta("property", "og:image", ogImage);
    setMeta("property", "og:image:width", "1200");
    setMeta("property", "og:image:height", "630");
    setMeta("property", "og:image:alt", ogImageAlt);
    setMeta(
      "property",
      "og:locale",
      seoLocale
        ? ((
            {
              es: "es_ES",
              fr: "fr_FR",
              de: "de_DE",
              pt: "pt_PT",
              ru: "ru_RU",
              id: "id_ID",
              sw: "sw_KE",
              ar: "ar_SA",
              hi: "hi_IN",
              zh: "zh_CN",
              ja: "ja_JP",
              nl: "nl_NL",
            } as Record<string, string>
          )[seoLocale] ?? "en_US")
        : "en_US",
    );

    // Twitter Cards
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", fullTitle);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", ogImage);
    setMeta("name", "twitter:image:alt", ogImageAlt);
    // The site's own X account unless a page names another (see
    // src/config/social-profiles.ts).
    {
      const twitterSite = meta.twitterSite || X_HANDLE;
      if (twitterSite) {
        setMeta("name", "twitter:site", twitterSite);
        setMeta("name", "twitter:creator", twitterSite);
      }
    }

    // Canonical URL, always set
    setLink("canonical", canonicalUrl);

    // Market/locale alternates (hreflang). Replace the whole generated set on
    // every render: a stale alternate left over from the previous page would
    // contradict the new canonical.
    document
      .querySelectorAll('link[rel="alternate"][data-seo-alternate]')
      .forEach((el) => el.remove());
    for (const alt of meta.alternates ?? []) {
      const href = absoluteAlternateHref(alt?.href);
      if (!alt?.hreflang || !href) continue;
      const link = document.createElement("link");
      link.setAttribute("rel", "alternate");
      link.setAttribute("hreflang", alt.hreflang);
      link.setAttribute("href", href);
      link.setAttribute("data-seo-alternate", "true");
      document.head.appendChild(link);
    }

    // A locale URL is a real page only when a reviewed translation for this
    // exact content has been published (content_translations). Then it keeps
    // its own canonical and is indexable. Otherwise it stays a machine-
    // translated view of the English page: canonical stays English and the
    // page is noindex, because an alternate set without real translated
    // content produces the near-duplicate cluster Search Console reports.

    // Robots. Since the 2026-10-23 i18n batch, locale-prefixed URLs serve
    // 200 (URL-durable language switching, netlify.toml) and carry a
    // server-side X-Robots-Tag: noindex header (public/_headers). This
    // client-side noindex is defense in depth: a locale page rendered
    // without the header (stale cache, dev server) still never presents
    // itself as indexable — indexable duplicates are exactly what
    // produced Search Console's "Alternate page with proper canonical" /
    // "Google chose different canonical" reports.
    const localeIsIndexable =
      !seoLocale || isLocalePathIndexable(seoLocale, window.location.pathname);

    const isStaging =
      typeof window !== "undefined" &&
      isStagingHostname(window.location.hostname);

    const holdsPrerenderedNoindex =
      PRERENDERED_ROBOTS.toLowerCase().includes("noindex") &&
      PRERENDERED_PATH === window.location.pathname.replace(/(.)\/$/, "$1");

    if (
      meta.noIndex ||
      !localeIsIndexable ||
      isStaging ||
      holdsPrerenderedNoindex
    ) {
      setMeta("name", "robots", "noindex, nofollow");
    } else {
      setMeta(
        "name",
        "robots",
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      );
    }

    // Structured data, single or array
    const sdIds: string[] = [];

    // Every block passes through the same normaliser the prerenderer uses
    // (scripts/lib/site-schema.mjs): the site graph in index.html is the one
    // Organization, WebSite and app, retired types are dropped and a page
    // carries one FAQPage. The prerendered FAQ (id="faq-structured-data")
    // already merges the page's guide questions, so when it is present a
    // hydrated FAQPage would only be a second copy and is not added.
    // The prerendered blocks describe the page the visitor landed on. After a
    // client-side navigation they would describe the wrong page, so they go.
    if (pathname !== PRERENDERED_PATH) removePrerenderedStructuredData();
    const staticFaq = !!document.getElementById("faq-structured-data");
    const isFaq = (d: unknown) =>
      !!d && (d as Record<string, unknown>)["@type"] === "FAQPage";

    const single = meta.structuredData
      ? normalizeSchemaList([meta.structuredData]).list.filter(
          (d: unknown) => !(staticFaq && isFaq(d)),
        )
      : [];
    const singleHasFaq = single.some(isFaq);
    const arrayBlocks = normalizeSchemaList(
      meta.structuredDataArray ?? [],
    ).list.filter((d: unknown) => !((staticFaq || singleHasFaq) && isFaq(d)));

    if (single.length === 1) {
      setStructuredData("page-structured-data", single[0]);
      sdIds.push("page-structured-data");
    } else if (single.length > 1) {
      setStructuredData("page-structured-data", {
        "@context": "https://schema.org",
        "@graph": single.map((n: Record<string, unknown>) => {
          const { ["@context"]: _ctx, ...rest } = n;
          return rest;
        }),
      });
      sdIds.push("page-structured-data");
    } else {
      removeStructuredData("page-structured-data");
    }

    arrayBlocks.forEach((data: object, index: number) => {
      const id = `page-structured-data-${index}`;
      setStructuredData(id, data);
      sdIds.push(id);
    });

    // Clean up old array-based structured data
    const maxArrayId =
      Math.max(meta.structuredDataArray?.length ?? 0, arrayBlocks.length) + 5;
    for (let i = arrayBlocks.length; i < maxArrayId + 5; i++) {
      removeStructuredData(`page-structured-data-${i}`);
    }

    // Calculator routes: the registry's listing copy is what the prerendered
    // <head> carries, so the hydrated page must end on the same title and
    // description or Google indexes the weaker page-level string instead.
    let cancelled = false;
    if (!shared && !seoLocale) {
      loadToolListingCopy()
        .then((copyFor) => {
          const current = window.location.pathname.replace(/(.)\/$/, "$1");
          const copy = copyFor(pathname);
          if (cancelled || !copy || current !== pathname) return;
          document.title = copy.title;
          setMeta("name", "description", copy.description);
          setMeta("property", "og:title", copy.title);
          setMeta("property", "og:description", copy.description);
          setMeta("name", "twitter:title", copy.title);
          setMeta("name", "twitter:description", copy.description);
        })
        .catch(() => {
          /* the page-level copy already set above stays in place */
        });
    }

    return () => {
      cancelled = true;
      removeStructuredData("page-structured-data");
      sdIds.forEach((id) => removeStructuredData(id));
      document
        .querySelectorAll('link[rel="alternate"][data-seo-alternate]')
        .forEach((el) => el.remove());
    };
    // The key stands for meta: same content, same head.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seoKey]);
}

export { SITE_URL };

/**
 * Injects the page's BreadcrumbList structured data (schema.org), the
 * standard site structure for every public page. Matches the JSON-LD
 * breadcrumbs established pages already emit.
 */
/**
 * Injects FAQPage structured data built from the same question and answer
 * strings the page displays. Google requires the markup to match visible
 * content, so pages must pass the rendered text, never a separate copy.
 */
export function useFaqJsonLd(items: { question: string; answer: string }[]) {
  useEffect(() => {
    if (items.length === 0) return;
    // Skip when prerendered FAQ structured data already exists on this page.
    if (document.getElementById("faq-structured-data")) {
      removeStructuredData("faq-jsonld");
      return;
    }
    setStructuredData("faq-jsonld", {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: items.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
    return () => removeStructuredData("faq-jsonld");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(items)]);
}

export function useBreadcrumbJsonLd(
  items: {
    name: string;
    path: string;
  }[],
) {
  useEffect(() => {
    if (items.length === 0) return;
    const data = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: SITE_URL,
        },
        ...items.map((it, i) => ({
          "@type": "ListItem",
          position: i + 2,
          name: it.name,
          // Netlify pretty URLs: trailing-slash form is the indexed one.
          item: `${SITE_URL}${(() => {
            const p = it.path.trim().replace(/\/+$/, "");
            if (!p) return "/";
            return `${p.startsWith("/") ? p : `/${p}`}/`;
          })()}`,
        })),
      ],
    };
    setStructuredData("breadcrumb-jsonld", data);
    return () => removeStructuredData("breadcrumb-jsonld");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(items)]);
}
