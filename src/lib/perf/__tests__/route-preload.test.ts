import { afterEach, describe, expect, it, vi } from "vitest";

import {
  installRoutePrefetch,
  preloadRoute,
  resetPreloadedRoutes,
  routeKey,
  type RouteLoader,
} from "@/lib/perf/route-preload";

/**
 * Warming a page's chunk is an optimisation, so these tests hold it to the two
 * things that can go wrong: it must not download anything the visitor did not
 * aim at, and it must never break the click it was meant to speed up.
 */

function loaderSpy() {
  const calls = { count: 0 };
  const loader: RouteLoader = () => {
    calls.count += 1;
    return Promise.resolve({ default: () => null });
  };
  return { loader, calls };
}

afterEach(() => {
  resetPreloadedRoutes();
  document.body.innerHTML = "";
});

describe("routeKey", () => {
  it("keeps a plain path and drops query, hash and trailing slash", () => {
    expect(routeKey("/tools")).toBe("/tools");
    expect(routeKey("/tools/")).toBe("/tools");
    expect(routeKey("/tools?page=2")).toBe("/tools");
    expect(routeKey("/tools#top")).toBe("/tools");
  });

  it("refuses anything that is not an in-app path", () => {
    expect(routeKey("https://example.com/tools")).toBeNull();
    expect(routeKey("#top")).toBeNull();
    expect(routeKey("")).toBeNull();
  });
});

describe("preloadRoute", () => {
  it("downloads the chunk for a route it knows", () => {
    const { loader, calls } = loaderSpy();
    expect(preloadRoute("/tools", { "/tools": loader })).toBe(true);
    expect(calls.count).toBe(1);
  });

  it("downloads once, however often the same link is hovered", () => {
    const { loader, calls } = loaderSpy();
    const loaders = { "/tools": loader };
    preloadRoute("/tools", loaders);
    preloadRoute("/tools", loaders);
    preloadRoute("/tools/", loaders);
    expect(calls.count).toBe(1);
  });

  it("stays silent for a route it does not know", () => {
    const { loader, calls } = loaderSpy();
    expect(preloadRoute("/somewhere-else", { "/tools": loader })).toBe(false);
    expect(calls.count).toBe(0);
  });

  it("retries after a failed download instead of giving up", async () => {
    let attempts = 0;
    const loader: RouteLoader = () => {
      attempts += 1;
      return attempts === 1
        ? Promise.reject(new Error("offline"))
        : Promise.resolve({});
    };
    preloadRoute("/tools", { "/tools": loader });
    await Promise.resolve();
    await Promise.resolve();
    expect(preloadRoute("/tools", { "/tools": loader })).toBe(true);
    expect(attempts).toBe(2);
  });
});

describe("installRoutePrefetch", () => {
  it("warms the page a pointer rests on", () => {
    const { loader, calls } = loaderSpy();
    const cleanup = installRoutePrefetch({ "/tools": loader });
    document.body.innerHTML = '<a href="/tools"><span>Tools</span></a>';
    const inner = document.querySelector("span")!;
    inner.dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(calls.count).toBe(1);
    cleanup();
  });

  it("warms the page a keyboard focus lands on", () => {
    const { loader, calls } = loaderSpy();
    const cleanup = installRoutePrefetch({ "/tools": loader });
    document.body.innerHTML = '<a href="/tools">Tools</a>';
    document
      .querySelector("a")!
      .dispatchEvent(new Event("focusin", { bubbles: true }));
    expect(calls.count).toBe(1);
    cleanup();
  });

  it("ignores a hover that is not on a link", () => {
    const { loader, calls } = loaderSpy();
    const cleanup = installRoutePrefetch({ "/tools": loader });
    document.body.innerHTML = "<p>Just words</p>";
    document
      .querySelector("p")!
      .dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(calls.count).toBe(0);
    cleanup();
  });

  it("stops warming once the layout unmounts", () => {
    const { loader, calls } = loaderSpy();
    const cleanup = installRoutePrefetch({ "/tools": loader });
    cleanup();
    document.body.innerHTML = '<a href="/tools">Tools</a>';
    document
      .querySelector("a")!
      .dispatchEvent(new Event("pointerover", { bubbles: true }));
    expect(calls.count).toBe(0);
  });
});
