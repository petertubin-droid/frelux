import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { Suspense } from "react";
import { BrowserRouter, Route, Routes, Link, Outlet } from "react-router-dom";
import { lazyPage } from "@/lib/perf/lazy-page";
import {
  collectRouteLoaders,
  preloadRoute,
  registerRouteLoaders,
  resetPreloadedRoutes,
  scheduleIdleNavigationWarm,
  warmNavigationLinks,
  IDLE_WARM_LIMIT,
} from "@/lib/perf/route-preload";
import {
  NavigationProgress,
  SHOW_DELAY_MS,
  navigationTarget,
} from "@/components/layout/NavigationProgress";

function page(name: string) {
  const factory = vi.fn(async () => ({ default: () => <h1>{name}</h1> }));
  return { factory, Page: lazyPage(factory) };
}

beforeEach(() => {
  resetPreloadedRoutes();
  window.history.replaceState({}, "", "/");
});
afterEach(() => vi.useRealTimers());

describe("lazyPage", () => {
  it("shares one download between an early warm and the click that opens it", async () => {
    const { factory, Page } = page("Tools");
    await Page.preload();
    render(
      <Suspense fallback={<p>loading</p>}>
        <Page />
      </Suspense>,
    );
    expect(await screen.findByRole("heading", { name: "Tools" })).toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("forgets a failed download so the next attempt retries", async () => {
    const factory = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ default: () => null });
    const Page = lazyPage(factory);
    await expect(Page.preload()).rejects.toThrow("offline");
    await expect(Page.preload()).resolves.toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(2);
  });
});

describe("route table registration", () => {
  it("maps every route, nested and parameterised, to its page download", () => {
    const home = page("Home");
    const listing = page("Listing");
    const newListing = page("New");
    const loaders = collectRouteLoaders(
      <>
        <Route element={<Outlet />}>
          <Route path="/" element={<home.Page />} />
          <Route path="/marketplace">
            <Route path="new" element={<Suspense><newListing.Page /></Suspense>} />
            <Route path=":id" element={<listing.Page />} />
          </Route>
          <Route path="*" element={<p>missing</p>} />
        </Route>
      </>,
    );
    expect(Object.keys(loaders).sort()).toEqual(
      ["/", "/marketplace/:id", "/marketplace/new"].sort(),
    );
  });

  it("warms a listing link through its pattern, once for all listings", () => {
    const listing = page("Listing");
    const newListing = page("New");
    registerRouteLoaders({
      "/marketplace/:id": listing.Page.preload,
      "/marketplace/new": newListing.Page.preload,
    });
    expect(preloadRoute("/marketplace/abc?tab=bids")).toBe(true);
    expect(preloadRoute("/marketplace/xyz")).toBe(false);
    expect(listing.factory).toHaveBeenCalledTimes(1);
    expect(preloadRoute("/marketplace/new")).toBe(true);
    expect(newListing.factory).toHaveBeenCalledTimes(1);
  });

  it("warms a link that carries a language prefix", () => {
    const tools = page("Tools");
    registerRouteLoaders({ "/tools": tools.Page.preload }, (p) =>
      p.replace(/^\/fr(?=\/|$)/, "") || "/",
    );
    expect(preloadRoute("/fr/tools")).toBe(true);
    expect(tools.factory).toHaveBeenCalledTimes(1);
  });
});

describe("warming the navigation on phones", () => {
  function nav(count: number) {
    const loaders: Record<string, () => Promise<unknown>> = {};
    const el = document.createElement("nav");
    for (let i = 0; i < count; i++) {
      loaders[`/p${i}`] = vi.fn(async () => ({}));
      const a = document.createElement("a");
      a.setAttribute("href", `/p${i}`);
      el.appendChild(a);
    }
    document.body.appendChild(el);
    registerRouteLoaders(loaders);
    return { el, loaders };
  }

  it("downloads nothing until the visitor starts using the page", () => {
    vi.useFakeTimers();
    const { el, loaders } = nav(3);
    const stop = scheduleIdleNavigationWarm(1500);
    vi.advanceTimersByTime(10_000);
    expect(loaders["/p0"]).not.toHaveBeenCalled();
    fireEvent.pointerDown(window);
    vi.advanceTimersByTime(1499);
    expect(loaders["/p0"]).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(loaders["/p0"]).toHaveBeenCalledTimes(1);
    stop();
    el.remove();
  });

  it(`warms at most ${IDLE_WARM_LIMIT} pages, one per idle moment`, () => {
    vi.useFakeTimers();
    const { el, loaders } = nav(IDLE_WARM_LIMIT + 3);
    const stop = scheduleIdleNavigationWarm(0);
    fireEvent.scroll(window);
    vi.advanceTimersByTime(250);
    const calledAfterFirst = Object.values(loaders).filter(
      (l) => (l as ReturnType<typeof vi.fn>).mock.calls.length,
    ).length;
    expect(calledAfterFirst).toBe(1);
    vi.advanceTimersByTime(60_000);
    const called = Object.values(loaders).filter(
      (l) => (l as ReturnType<typeof vi.fn>).mock.calls.length,
    ).length;
    expect(called).toBe(IDLE_WARM_LIMIT);
    stop();
    el.remove();
  });

  it("stays off on Data Saver", () => {
    const { el, loaders } = nav(2);
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
      configurable: true,
    });
    expect(warmNavigationLinks(document)).toBe(0);
    expect(loaders["/p0"]).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "connection", { value: undefined, configurable: true });
    el.remove();
  });
});

describe("moving between pages", () => {
  it("keeps the current page on screen while the next one downloads", async () => {
    let release!: (m: { default: () => JSX.Element }) => void;
    const Slow = lazyPage(
      () => new Promise<{ default: () => JSX.Element }>((r) => (release = r)),
    );
    function Shell() {
      return (
        <>
          <NavigationProgress />
          <Link to="/slow">Go</Link>
          <Suspense fallback={<p>Full-screen loader</p>}>
            <Outlet />
          </Suspense>
        </>
      );
    }
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<h1>Current page</h1>} />
            <Route path="/slow" element={<Slow />} />
          </Route>
        </Routes>
      </BrowserRouter>,
    );
    fireEvent.click(screen.getByText("Go"));
    await act(async () => {
      vi.advanceTimersByTime(SHOW_DELAY_MS + 10);
    });
    expect(screen.getByRole("heading", { name: "Current page" })).toBeTruthy();
    expect(screen.queryByText("Full-screen loader")).toBeNull();
    expect(screen.getByRole("progressbar", { name: "Loading page" })).toBeTruthy();
    await act(async () => {
      release({ default: () => <h1>Next page</h1> });
    });
    expect(await screen.findByRole("heading", { name: "Next page" })).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("shows no bar for a navigation that lands quickly", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <BrowserRouter>
        <NavigationProgress />
        <Link to="/b">B</Link>
        <Routes>
          <Route path="/" element={<h1>A</h1>} />
          <Route path="/b" element={<h1>B page</h1>} />
        </Routes>
      </BrowserRouter>,
    );
    fireEvent.click(screen.getByText("B"));
    await act(async () => {
      vi.advanceTimersByTime(SHOW_DELAY_MS * 3);
    });
    expect(screen.getByRole("heading", { name: "B page" })).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("ignores clicks that do not open another page here", () => {
    const make = (attrs: Record<string, string>) => {
      const a = document.createElement("a");
      for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
      document.body.appendChild(a);
      return a;
    };
    const click = (a: Element, init: MouseEventInit = {}) => {
      const e = new MouseEvent("click", { bubbles: true, button: 0, ...init });
      Object.defineProperty(e, "target", { value: a });
      return navigationTarget(e, "/here", window.location.origin);
    };
    expect(click(make({ href: "/tools" }))).toBe("/tools");
    expect(click(make({ href: "/here#top" }))).toBeNull();
    expect(click(make({ href: "https://example.com/x" }))).toBeNull();
    expect(click(make({ href: "/tools", target: "_blank" }))).toBeNull();
    expect(click(make({ href: "/file.pdf", download: "" }))).toBeNull();
    expect(click(make({ href: "/tools" }), { ctrlKey: true })).toBeNull();
  });
});
