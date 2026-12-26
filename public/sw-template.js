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
const CACHE_VERSION = 'frelux-v6';
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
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
        const cached = await cache.match(key);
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
      caches.match(request).then((cached) => {
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.status === 200) {
              const clone = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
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
});

// =========================================================
// PUSH NOTIFICATIONS (unchanged from v3)
// =========================================================

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'FRELUX SMART CALC', body: event.data.text() };
  }

  const title = payload.title || 'FRELUX SMART CALC';
  const body = payload.body || '';
  const url = payload.url || '/messages';
  const icon = payload.icon || '/icon-192.png';
  const badge = payload.badge || '/icon-192.png';
  const tag = payload.tag || 'frelux-message';

  const options = {
    body,
    icon,
    badge,
    tag,
    data: { url },
    requireInteraction: payload.requireInteraction || false,
    actions: payload.actions || [
      { action: 'view', title: 'View' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

function safeTargetUrl(rawUrl) {
  try {
    const resolved = new URL(rawUrl || '/', self.location.origin);
    if (resolved.origin !== self.location.origin) {
      return `${self.location.origin}/`;
    }
    return resolved.href;
  } catch {
    return `${self.location.origin}/`;
  }
}

// Handle notification click - focus or open the relevant page
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const targetUrl = safeTargetUrl(event.notification.data?.url || '/messages');
  const parsed = new URL(targetUrl);
  const internalPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({ type: 'NOTIFICATION_CLICK', url: internalPath });
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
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
          type: 'window',
          includeUncontrolled: true,
        });
        const payload = {
          type: 'PUSH_SUBSCRIPTION_CHANGED',
          oldEndpoint: oldSub ? oldSub.endpoint : null,
          subscription: nextSub.toJSON(),
        };
        for (const client of clients) {
          client.postMessage(payload);
        }
      } catch {
        /* best-effort; re-synced on next visit */
      }
    })()
  );
});
