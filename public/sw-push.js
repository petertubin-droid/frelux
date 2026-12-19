// =========================================================
// FRELUX: Web Push service worker
//
// Displays encrypted push notifications for Pro Connect
// messages, material price updates, new feature releases,
// and workflow events even when the site is closed.
// Does not intercept fetch requests.
// =========================================================

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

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
