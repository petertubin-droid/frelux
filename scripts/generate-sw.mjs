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
import { existsSync, readFileSync, writeFileSync } from "fs";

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
