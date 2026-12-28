/**
 * Generate the production service worker using Workbox injectManifest.
 *
 * Takes public/sw-template.js, injects a precache manifest and writes the
 * final worker to dist/app-sw.js.
 *
 * What is precached (downloaded once, on install) is deliberately small: the
 * offline page, the app shell's own JS/CSS (the files dist/index.html loads),
 * the self-hosted fonts and the app icons. Precaching every chunk of a
 * 100-tool site would download tens of megabytes over a phone's mobile data on
 * the first visit, and one failed file fails the whole install. Every other
 * chunk, and every page, is cached the first time it is used (runtime caching
 * in sw-template.js), so a calculator opened once keeps working offline.
 *
 * The Workbox runtime is copied into dist/ rather than loaded from Google's
 * CDN, so the worker installs on connections where that CDN is unreachable.
 *
 * Run AFTER `vite build` and `prerender.mjs` (needs all dist/ files present).
 * Usage: node scripts/generate-sw.mjs
 */
import { copyWorkboxLibraries, injectManifest } from "workbox-build";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "fs";

const swSrc = "public/sw-template.js";
const swDest = "dist/app-sw.js";
const distDir = "dist";

if (!existsSync(swSrc)) {
  console.error("❌ public/sw-template.js not found.");
  process.exit(1);
}
if (!existsSync(distDir)) {
  console.error("❌ dist/ not found. Run `vite build` first.");
  process.exit(1);
}
if (!existsSync(`${distDir}/offline.html`)) {
  console.error("❌ dist/offline.html not found (public/offline.html is the offline fallback page).");
  process.exit(1);
}

/** The /assets/ files the built shell loads directly (entry, preloads, CSS). */
function shellAssets(indexHtml) {
  const found = new Set();
  const pattern = /(?:src|href)="\/(assets\/[^"?#]+\.(?:js|css))"/g;
  for (const match of indexHtml.matchAll(pattern)) found.add(match[1]);
  return [...found].sort();
}

const shell = shellAssets(readFileSync(`${distDir}/index.html`, "utf8"));
if (shell.length === 0) {
  console.error("❌ No /assets/ entry files found in dist/index.html.");
  process.exit(1);
}

/**
 * Calculators saved ahead of time for the first offline launch. The routes come
 * from src/App.tsx (every path naming a calculator or estimator, plus the
 * lazily loaded page component each one renders); the files each page needs
 * come from Vite's build manifest: the page chunk, everything it imports or
 * loads later (dynamic imports such as panels opened on demand) and their CSS.
 * Written to dist/offline-bundle.json; the worker downloads it when the
 * installed app asks.
 */
const OFFLINE_ROUTE = /(calculator|estimator)/;
const OFFLINE_BUNDLE_LIMIT = 40 * 1024 * 1024;
// Heavy optional libraries a calculator only loads for an export or a map.
const OFFLINE_SKIP = /(supabase-vendor|maplibre|web-ifc|three|jspdf|html2canvas|xlsx|pdf\.worker)/i;
function calculatorRoutes() {
  const app = readFileSync("src/App.tsx", "utf8");
  const lazyFiles = new Map();
  for (const m of app.matchAll(/const (\w+) = lazy\w*\(\s*\(\)\s*=>\s*import\(\s*"@\/([^"]+)"\s*\)/g)) {
    lazyFiles.set(m[1], m[2]);
  }
  const routes = new Map();
  // Split on the <Route> element only: "<Route" alone also cuts at the
  // <RoutePage> wrapper inside a route, which hid the page component and
  // dropped every wrapped calculator (paint, tiles, ...) from the bundle.
  for (const block of app.split(/<Route(?=\s)/).slice(1)) {
    const path = block.match(/^\s*path="(\/[^"]*)"/)?.[1];
    if (!path || !OFFLINE_ROUTE.test(path) || /[:*]/.test(path)) continue;
    const component = [...block.matchAll(/<([A-Z]\w*)[\s/>]/g)].map((m) => m[1]).find((name) => lazyFiles.has(name));
    if (component) routes.set(path, `src/${lazyFiles.get(component)}`);
  }
  return routes;
}
function offlineBundle() {
  const manifestPath = `${distDir}/.vite/manifest.json`;
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const keyFor = (source) =>
    [source, `${source}.tsx`, `${source}.ts`, `${source}/index.tsx`, `${source}/index.ts`].find((k) => manifest[k]);
  const assets = new Set();
  const seen = new Set();
  const visit = (key) => {
    const entry = manifest[key];
    if (!entry || seen.has(key) || OFFLINE_SKIP.test(entry.file) || OFFLINE_SKIP.test(key)) return;
    seen.add(key);
    if (entry.isEntry) {
      // The shell is precached already, but the layout loads parts of every
      // calculator page lazily (size bar, guide, footer): keep those too.
      for (const child of entry.dynamicImports || []) {
        if (child.startsWith("src/components/") && !/\/ads\/|Ad(Slot|sterra)|Monetag/.test(child)) visit(child);
      }
      return;
    }
    assets.add(entry.file);
    for (const css of entry.css || []) assets.add(css);
    for (const child of [...(entry.imports || []), ...(entry.dynamicImports || [])]) visit(child);
  };
  const pages = [];
  for (const key of Object.keys(manifest)) if (manifest[key].isEntry) visit(key);
  for (const [path, source] of calculatorRoutes()) {
    const key = keyFor(source);
    if (!key) continue;
    visit(key);
    if (existsSync(`${distDir}${path}/index.html`)) pages.push(path);
  }
  const files = [...assets].sort();
  const bytes = files.reduce((sum, file) => sum + (existsSync(`${distDir}/${file}`) ? statSync(`${distDir}/${file}`).size : 0), 0);
  return { pages: pages.sort(), assets: files.map((file) => `/${file}`), bytes };
}
const bundle = offlineBundle();
// The build manifest only feeds this step; it is not part of the site.
rmSync(`${distDir}/.vite`, { recursive: true, force: true });
if (!bundle || bundle.pages.length === 0 || bundle.assets.length === 0) {
  console.error("❌ Offline calculator bundle is empty (needs build.manifest in vite.config.ts and prerendered calculator pages).");
  process.exit(1);
}
if (bundle.bytes > OFFLINE_BUNDLE_LIMIT) {
  console.error(`❌ Offline calculator bundle is ${(bundle.bytes / 1048576).toFixed(1)} MB, over the ${OFFLINE_BUNDLE_LIMIT / 1048576} MB limit.`);
  process.exit(1);
}
writeFileSync(`${distDir}/offline-bundle.json`, JSON.stringify({ pages: bundle.pages, assets: bundle.assets }));
console.log(`✅ Offline bundle — ${bundle.pages.length} calculator pages, ${bundle.assets.length} files (${(bundle.bytes / 1048576).toFixed(1)} MB)`);

const workboxDir = await copyWorkboxLibraries(distDir);

const { count, size, warnings } = await injectManifest({
  swSrc,
  swDest,
  globDirectory: distDir,
  globPatterns: [
    "offline.html",
    "manifest.json",
    "brand/icon-192.png",
    "brand/icon-512.png",
    "brand/favicon-32.png",
    "fonts/*.{woff2,css}",
    ...shell,
  ],
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
  dontCacheBustURLsMatching: /\.\w{8,}\./, // content-hashed files
});
for (const warning of warnings) console.warn(`⚠️  ${warning}`);

const worker = readFileSync(swDest, "utf8");
if (!worker.includes("__WORKBOX_DIR__")) {
  console.error("❌ sw-template.js no longer names __WORKBOX_DIR__; the Workbox runtime path was not set.");
  process.exit(1);
}
writeFileSync(swDest, worker.replaceAll("__WORKBOX_DIR__", workboxDir));

console.log(
  `✅ Service Worker generated — ${count} files precached (${(size / 1024).toFixed(1)}KB), Workbox runtime in /${workboxDir}/`,
);
