# Sitemap and indexability handoff

Updated 2026-12-28.

## What production served (crawl of https://freluxtools.com/sitemap.xml, 2026-12-28)

- 3,192 URLs listed; 3,190 answered 200, 2 answered 301.
- 152 listed URLs answered `X-Robots-Tag: noindex, nofollow`: 150 `/es/...` English clones,
  `/document-studio/` and `/compliance/data-residency/`.
- The 301s: `/learn/nigerian-building-regulations-what-you-need-to-know/` and
  `/learn/how-to-estimate-screeding-costs-nigeria/` (renamed articles).
- Every URL carried the same `<lastmod>`.

## Root causes

1. `scripts/generate-sitemap.mjs` never read the host's redirect and header rules
   (`netlify.toml`, `public/_redirects`, `public/_headers`).
2. Locale URLs were seeded from the committed `public/sitemap.xml`, so a locale URL listed
   once was listed forever.
3. The lastmod fingerprint hashed the whole HTML, so a shared header/footer or bundle-hash
   change re-dated every page, and CI cannot commit the manifest, so changed pages were
   dated "today" on every deploy.
4. `! X-Robots-Tag` in `public/_headers` does not unset the header on Netlify; `/es/learn/*`
   is still noindexed at the edge.

## Fixes

- `scripts/lib/sitemap-exclusions.mjs`: parses the three host files and drops redirect
  sources, header-noindexed paths and unlaunched locale prefixes. Query-only and
  conditional redirects, rewrites (200) and slash normalisations are not drops.
- `scripts/lib/sitemap-lastmod.mjs`: fingerprints page content only (no head, scripts,
  header, nav, footer, asset hashes); keeps recorded dates across the hash-format change;
  in CI an unknown date is omitted instead of guessed.
- The generator logs every dropped URL with its reason.

## Tests

- `src/lib/__tests__/sitemap-indexability.behavior.test.ts` (18): pattern matching,
  redirect/header parsing, the real config dropping exactly the 2026-12-28 failures,
  the committed sitemap having no redirect/noindex/locale URL, robots.txt, lastmod rules.
- `e2e/sitemap-indexability.spec.ts` (11, Playwright): fetches `/sitemap.xml` from the
  built site, checks every prerendered URL for 200, self-canonical, no noindex, unique
  title, one h1, and opens a sample in Chromium to confirm hydration keeps it indexable.
- `src/lib/sitemap-inventory.test.ts`: host-level exclusions count as deliberate.

## Open

- Locale pages: when a locale is really translated, add it to `INDEXABLE_LOCALE_CODES`
  and remove its noindex block from `public/_headers` (deleting, not `!`-unsetting).
- `/blueprint-takeoff/` showed "Sign In or Create Account" after hydration in a local
  build without Supabase env; check in production that crawlers see the tool page.
- 26 listed pages under 250 words (category hubs, market profiles).
- One duplicate GB title pair: "Through-colour silicone render: UK guide".
- Duplex plans hand the Build-to-Roof engine `number_of_floors: 1` (see plan-costing).
