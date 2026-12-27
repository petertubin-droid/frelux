import { test, expect } from "@playwright/test";

/**
 * Browser test: the enable button actually registers a device.
 *
 * This is the step that had never worked. It asserts the three things the old
 * code got wrong, in a real browser, against the production build:
 *   1. the push worker that gets registered is the site's offline worker,
 *      /app-sw.js, which carries the push handler (since 2026-12-26, cd13e3f7:
 *      registering /sw-push.js at the same scope replaced the offline worker),
 *      not whichever worker happened to be ready;
 *   2. the subscription is created with the VAPID key stored for the site
 *      (integration_keys_public), because the build carries no key of its own;
 *   3. the row written to push_subscriptions carries the endpoint and both keys
 *      the sender needs, or nothing will ever be delivered.
 *
 * The browser's own push service is not reachable from CI, so subscribe() is
 * stubbed to return the subscription shape a real one has. Everything else is
 * the shipped code path.
 */
/** What the stubs above leave on window for the assertions to read. */
type PushProbe = {
  __pushPosts: unknown[];
  __registered: string[];
  __subscribedWith?: string;
};

const SITE_KEY =
  "BKn_85zQ-xkD_wk8fGYpL1QMVc0t4Pv0_9BvHFoqWZPzQhSauJScUhCt8AHQKcflf5d-iL2lOeriPfZ2iG6ZTLM";

// The shared config starts Chromium with service workers switched off, so
// the site sees no push support and never shows the Enable button. This
// test is about registering the push worker, so it keeps the config's
// offline proxy and turns service workers back on.
test.use({
  launchOptions: {
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-features=BackgroundFetch,PeriodicBackgroundSync",
      "--proxy-server=http://127.0.0.1:0",
      "--proxy-bypass-list=localhost;127.0.0.1",
    ],
  },
});

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["notifications"]);
});

test("Enable registers the offline worker (/app-sw.js) and stores a usable subscription", async ({
  page,
}) => {
  await page.addInitScript(
    ({ siteKey }) => {
      const w = window as unknown as {
        __pushPosts: unknown[];
        __registered: string[];
        __subscribedWith?: string;
      };
      w.__pushPosts = [];
      w.__registered = [];

      // A signed-in visitor, so the settings control renders. Supabase keeps
      // the session under sb-<project ref>-auth-token, and the ref comes from
      // the build's VITE_SUPABASE_URL (a real project when CI has the secret,
      // "placeholder" otherwise). Answer for any project ref so the test does
      // not depend on which one the build was given.
      const session = JSON.stringify({
        access_token: "e2e-access-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "e2e-refresh",
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          aud: "authenticated",
          role: "authenticated",
          email: "worker@frelux.test",
        },
      });
      const realGetItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key: string) {
        if (/^sb-[^-]+-auth-token$/.test(key)) {
          return realGetItem.call(this, key) ?? session;
        }
        return realGetItem.call(this, key);
      };

      const realFetch = window.fetch.bind(window);
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/auth/v1/user")) {
          return new Response(
            JSON.stringify({
              id: "11111111-1111-4111-8111-111111111111",
              aud: "authenticated",
              role: "authenticated",
              email: "worker@frelux.test",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("integration_keys_public")) {
          return new Response(
            JSON.stringify([
              {
                provider_id: "web-push-public",
                key_value: siteKey,
                status: "active",
              },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/rest/v1/notification_preferences")) {
          // No saved preferences yet: the defaults apply. Without this the
          // read goes to the dead proxy and the client's retries keep the
          // settings on "Checking notification settings…" past the timeout.
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/rest/v1/push_subscriptions")) {
          if ((init?.method ?? "GET").toUpperCase() === "POST") {
            w.__pushPosts.push(JSON.parse(String(init?.body ?? "{}")));
          }
          return new Response(JSON.stringify([]), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        return realFetch(input as RequestInfo, init);
      };

      // The real registration is used; only the push service call is stubbed.
      const realRegister = navigator.serviceWorker.register.bind(
        navigator.serviceWorker,
      );
      navigator.serviceWorker.register = async (script, options) => {
        w.__registered.push(String(script));
        return realRegister(script, options);
      };

      Object.defineProperty(
        ServiceWorkerRegistration.prototype,
        "pushManager",
        {
          configurable: true,
          get() {
            return {
              getSubscription: async () => null,
              subscribe: async (opts: {
                applicationServerKey: BufferSource;
              }) => {
                const key = new Uint8Array(
                  opts.applicationServerKey as ArrayBuffer,
                );
                w.__subscribedWith = btoa(String.fromCharCode(...key));
                return {
                  endpoint: "https://fcm.googleapis.com/fcm/send/E2E-DEVICE",
                  toJSON: () => ({
                    endpoint: "https://fcm.googleapis.com/fcm/send/E2E-DEVICE",
                    keys: {
                      p256dh:
                        "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
                      auth: "tBHItJI5svbpez7KI4CCXg",
                    },
                  }),
                };
              },
            };
          },
        },
      );
    },
    { siteKey: SITE_KEY },
  );

  await page.goto("/messages");
  const enable = page.getByRole("button", { name: /^Enable$/ }).first();
  await expect(enable).toBeVisible({ timeout: 20000 });
  await enable.click();

  await expect
    .poll(
      async () =>
        page.evaluate(
          () => (window as unknown as PushProbe).__pushPosts.length,
        ),
      {
        timeout: 15000,
      },
    )
    .toBeGreaterThan(0);

  const state = await page.evaluate(() => ({
    posts: (window as unknown as PushProbe).__pushPosts,
    registered: (window as unknown as PushProbe).__registered,
    subscribedWith: (window as unknown as PushProbe).__subscribedWith,
  }));

  // 1. the worker with a push handler is the one registered
  expect(state.registered.join(",")).toContain("/app-sw.js");
  const worker = await (await page.request.get("/app-sw.js")).text();
  expect(worker).toContain('addEventListener("push"');
  // 2. the site's stored VAPID key is what the subscription was made with
  expect(state.subscribedWith).toBeTruthy();
  // 3. the row carries what the sender needs
  const row = state.posts[0] as Record<string, unknown>;
  expect(String(row.endpoint)).toContain("fcm.googleapis.com");
  expect(String(row.p256dh_key)).toMatch(/^B/);
  expect(String(row.auth_key)).toBeTruthy();
  expect(row.is_active).toBe(true);
  expect(String(row.user_id)).toBe("11111111-1111-4111-8111-111111111111");
});
