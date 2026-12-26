// FRELUX - Service Worker v4 (Workbox-powered precaching)
//
// This file is used as a TEMPLATE by scripts/generate-sw.mjs (workbox-build
// injectManifest). The Workbox marker below is replaced at build time
// with the actual precache manifest of all built assets.
//
// Features:
//   - Precache the app shell, fonts, icons and offline page (scripts/generate-sw.mjs)
//   - Network-first for navigation (fresh pages, offline fallback)
//   - Stale-while-revalidate for same-origin static assets
//   - Push notification support (unchanged from v3)

// Load the Workbox runtime. scripts/generate-sw.mjs copies it into dist/ and
// replaces __WORKBOX_DIR__ with that folder, so the worker installs with no
// third-party CDN (blocked or unreachable on many site connections, and a
// failed importScripts means the worker never activates at all).
// Without this import, self.workbox is undefined, the SW throws at
// install and never activates, which kills precaching and the
// browser install prompt entirely.
importScripts('/__WORKBOX_DIR__/workbox-sw.js');
self.workbox.setConfig({ modulePathPrefix: '/__WORKBOX_DIR__/' });

// ── Precache manifest (injected by workbox-build) ──────────────
const precacheManifest = self.__WB_MANIFEST || [];

const { precacheAndRoute } = self.workbox.precaching;

// Precache all built assets - this is the core upgrade from v3.
// Returning visitors load JS/CSS/fonts instantly from cache.
precacheAndRoute(precacheManifest);

// ── Runtime caching strategies ──────────────────────────────────
const CACHE_VERSION = 'frelux-v7';
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
// Calculators saved ahead of time for the first offline launch, from
// /offline-bundle.json (written by scripts/generate-sw.mjs). Kept apart from
// the page and runtime caches so their size limits never evict them.
const OFFLINE_CACHE = `${CACHE_VERSION}-offline`;
const OFFLINE_BUNDLE_URL = '/offline-bundle.json';
// Images and scripts cached as they are used; the oldest go first.
const MAX_RUNTIME_ENTRIES = 250;
// Pages kept for offline use. public/offline.html lists this cache, so the
// name is matched there as /^frelux-v\d+-pages$/.
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const OFFLINE_URL = '/offline.html';
// The most pages kept for offline use; the oldest go first.
const MAX_PAGES = 60;
// A navigation that takes longer than this on a weak signal falls back to a
// saved copy (or the offline page) instead of a blank screen.
const NAVIGATION_TIMEOUT_MS = 8000;

async function trimPageCache() {
  const cache = await caches.open(PAGE_CACHE);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_PAGES; i += 1) {
    await cache.delete(keys[i]);
  }
}

async function trimRuntimeCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_RUNTIME_ENTRIES; i += 1) {
    await cache.delete(keys[i]);
  }
}

// Download the calculators listed in /offline-bundle.json so they open with no
// signal even if never visited. Runs when a page asks (installed app, not on
// Data Saver), skips files already saved, and stops quietly when offline.
let warming = null;
async function warmOfflineBundle() {
  const response = await fetch(OFFLINE_BUNDLE_URL, { cache: 'no-store' });
  if (!response.ok) return { saved: 0, total: 0 };
  const bundle = await response.json();
  const cache = await caches.open(OFFLINE_CACHE);
  const wanted = [...(bundle.assets || []), ...(bundle.pages || [])];
  const keep = new Set(wanted.map((path) => new URL(path, self.location.origin).href));
  for (const key of await cache.keys()) {
    if (!keep.has(key.url)) await cache.delete(key);
  }
  let saved = 0;
  for (const path of wanted) {
    const url = new URL(path, self.location.origin).href;
    if (await cache.match(url)) { saved += 1; continue; }
    try {
      const res = await fetch(url, { credentials: 'same-origin' });
      if (res.ok && res.type === 'basic') { await cache.put(url, res); saved += 1; }
    } catch {
      break; // offline again: resume next time
    }
  }
  return { saved, total: wanted.length };
}

function withTimeout(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      () => { clearTimeout(timer); resolve(null); },
    );
  });
}

// Take control immediately when a new SW version deploys - a returning
// visitor with a long-lived tab must not keep running stale ad/JS code
// until every tab closes. Precache revision changes on every build, so
// this only fires when a genuinely new build is deployed.
self.addEventListener('install', () => {
  self.skipWaiting();
});

// Clean up old caches on activate
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('frelux-') && !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch - custom routing for navigation and static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Skip cross-origin requests (Supabase, analytics)
  if (url.origin !== self.location.origin) return;

  // Skip admin routes - always fetch fresh
  if (url.pathname.startsWith('/admin')) return;

  // Navigation requests - cache first, refresh in the background.
  // On a poor connection the network-first version left the user staring at
  // nothing for however long the request took. Serving the cached page and
  // revalidating behind it means a repeat visit paints immediately; the next
  // visit already has the update. A page never opened before goes to the
  // network; with no connection (or none within NAVIGATION_TIMEOUT_MS) it
  // gets the offline page, never the browser's offline dinosaur, which Google
  // Play reviews as a broken app.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        // Query strings (?source=app, ?utm_...) do not change the page.
        const key = new Request(url.origin + url.pathname);
        const cache = await caches.open(PAGE_CACHE);
        const cached =
          (await cache.match(key)) ||
          (await caches.open(OFFLINE_CACHE).then((c) => c.match(key, { ignoreVary: true })));
        const network = fetch(request)
          .then(async (response) => {
            if (response && response.ok && response.type === 'basic') {
              await cache.put(key, response.clone());
              await trimPageCache();
            }
            return response;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(network);
          return cached;
        }
        const fresh = await withTimeout(network, NAVIGATION_TIMEOUT_MS);
        if (fresh) return fresh;
        return (
          (await self.workbox.precaching.matchPrecache(OFFLINE_URL)) ||
          new Response(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FRELUX is offline</title><p style="font:16px system-ui;padding:24px">You are offline. Reconnect and try again.</p><button onclick="location.reload()">Try again</button>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 },
          )
        );
      })(),
    );
    return;
  }

  // Same-origin static assets - stale-while-revalidate
  // (Workbox precache already handles precached assets; this catches runtime)
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.match(/\.(woff2|png|jpg|svg|webp|ico)$/)
  ) {
    event.respondWith(
      // ignoreVary: a module script asks with an Origin header, the pre-saved
      // copy was fetched without one, and a "Vary: Origin" reply would
      // otherwise never match offline.
      caches.match(request, { ignoreVary: true }).then((cached) => {
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.status === 200) {
              const clone = response.clone();
              caches
                .open(RUNTIME_CACHE)
                .then((cache) => cache.put(request, clone))
                .then(trimRuntimeCache)
                .catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }
});

// Listen for messages from the page
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'WARM_OFFLINE') {
    if (!warming) {
      warming = warmOfflineBundle()
        .catch(() => ({ saved: 0, total: 0 }))
        .finally(() => { warming = null; });
    }
    const port = event.ports && event.ports[0];
    event.waitUntil(
      warming.then((result) => { if (port) port.postMessage({ type: 'OFFLINE_READY', ...result }); }),
    );
  }
});

// =========================================================
// PUSH NOTIFICATIONS
// Same handlers as public/sw-push.js. In production this worker is the only
// one at scope "/", so it must show notifications itself: registering
// /sw-push.js at the same scope would replace this worker and switch
// offline mode off until the next page load.
// =========================================================

function safeTargetUrl(rawUrl) {
  try {
    const resolved = new URL(rawUrl || "/", self.location.origin);
    if (resolved.origin !== self.location.origin) {
      return `${self.location.origin}/`;
    }
    return resolved.href;
  } catch {
    return `${self.location.origin}/`;
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    try {
      const text = event.data ? event.data.text() : "";
      data = text ? { title: "Frelux update", body: text } : {};
    } catch {
      data = {};
    }
  }

  const title = (data && data.title) || "Frelux update";
  const category = (data && data.category) || "system";
  const targetUrl = safeTargetUrl(data && data.url);
  const options = {
    body: (data && data.body) || "",
    tag: (data && data.tag) || `frelux-${category}`,
    icon: (data && data.icon) || "/icon-192.png",
    badge: (data && data.badge) || "/icon-192.png",
    requireInteraction: Boolean(data && data.requireInteraction),
    actions: Array.isArray(data && data.actions)
      ? data.actions
      : [
          { action: "view", title: "Open" },
          { action: "dismiss", title: "Dismiss" },
        ],
    data: { url: targetUrl, category },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const targetUrl = safeTargetUrl(
    event.notification.data && event.notification.data.url,
  );
  const targetPath = new URL(targetUrl);
  const internalPath = `${targetPath.pathname}${targetPath.search}${targetPath.hash}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            client.url &&
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            if ("navigate" in client) {
              return client
                .navigate(targetUrl)
                .then(() => client.focus())
                .catch(() => {
                  client.postMessage({
                    type: "NOTIFICATION_CLICK",
                    url: internalPath,
                  });
                  return client.focus();
                });
            }
            client.postMessage({
              type: "NOTIFICATION_CLICK",
              url: internalPath,
            });
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const oldSub = event.oldSubscription;
        const appServerKey = oldSub && oldSub.options
          ? oldSub.options.applicationServerKey
          : null;
        let nextSub = event.newSubscription || null;
        if (!nextSub && appServerKey) {
          nextSub = await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey,
          });
        }
        if (!nextSub) return;
        const clients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        const payload = {
          type: "PUSH_SUBSCRIPTION_CHANGED",
          oldEndpoint: oldSub ? oldSub.endpoint : null,
          subscription: nextSub.toJSON(),
        };
        for (const client of clients) {
          client.postMessage(payload);
        }
      } catch {
        /* best-effort; user will re-sync on next visit */
      }
    })(),
  );
});
