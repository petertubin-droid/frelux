/**
 * Warm a page's chunk before the click lands.
 *
 * Every page is a lazy route, so selecting one costs a chunk download before
 * the first paint of that screen. The chunk is the part of the wait we can
 * remove: when a pointer rests on a link, or a keyboard user tabs onto it, the
 * visitor has told us which screen they are about to open, so the download can
 * start then and finish before they click.
 *
 * Deliberate limits:
 *   * Only the routes a visitor actually aims at are warmed. Nothing is
 *     downloaded for links that are never touched, so a first visit is not
 *     charged for screens nobody opens.
 *   * Each route is warmed once. A repeat hover does nothing, and a warm that
 *     fails is forgotten so a later hover can retry it.
 *   * A warm failure is silent. It is an optimisation, never a feature: if the
 *     download fails the click still loads the page the normal way.
 */

import { Children, isValidElement, type ReactNode } from "react";
import { Route, matchPath } from "react-router-dom";
import { preloadOf } from "@/lib/perf/lazy-page";

export type RouteLoader = () => Promise<unknown>;

/**
 * The destinations a visitor picks most often from the navigation. A route
 * missing here is simply not warmed; it still opens normally.
 */
export const ROUTE_LOADERS: Record<string, RouteLoader> = {
  "/start-building": () => import("@/pages/StartBuilding"),
  "/construction-tools": () => import("@/pages/ConstructionTools"),
  "/paint-calculator": () => import("@/pages/PaintingCalculatorHub"),
  "/tile-calculator": () => import("@/pages/TileCalculatorHub"),
  "/build-to-roof-estimator": () => import("@/pages/BuildToRoofEstimator"),
  "/building-types": () => import("@/pages/BuildingTypes"),
  "/plan-studio": () => import("@/pages/PlanStudio"),
};

/** Routes already asked for, so a second hover costs nothing. */
const warmed = new Set<string>();

/**
 * Every route in the app and the page download it needs, registered once from
 * the route table in App.tsx. Keys are route patterns ("/marketplace/:id").
 */
let registered: Record<string, RouteLoader> = {};
let registeredPatterns: string[] = [];
let normalize: (path: string) => string = (path) => path;

/**
 * Registers the app's route table. `normalizePath` strips what a link may
 * carry that the table does not, such as a language prefix.
 */
export function registerRouteLoaders(
  loaders: Record<string, RouteLoader>,
  normalizePath?: (path: string) => string,
) {
  registered = { ...loaders };
  // Static segments before parameters: "/marketplace/new" beats ":id".
  const params = (p: string) => p.split(":").length - 1;
  registeredPatterns = Object.keys(registered)
    .filter((p) => p.includes(":"))
    .sort((a, b) => params(a) - params(b) || b.length - a.length);
  if (normalizePath) normalize = normalizePath;
}

function joinPath(parent: string, child: string): string {
  if (child.startsWith("/")) return child;
  const base = parent.endsWith("/") ? parent : `${parent}/`;
  return `${base}${child}`;
}

/** The first page download found inside a route element (through wrappers). */
function findPreload(node: ReactNode, depth = 0): RouteLoader | null {
  if (!isValidElement(node) || depth > 8) return null;
  const own = preloadOf(node.type);
  if (own) return own;
  const props = node.props as { children?: ReactNode };
  let found: RouteLoader | null = null;
  Children.forEach(props.children, (child) => {
    if (!found) found = findPreload(child, depth + 1);
  });
  return found;
}

/**
 * Walks a React Router route tree (the JSX given to <Routes>) and maps each
 * route path to the page download its element needs.
 */
export function collectRouteLoaders(
  tree: ReactNode,
  parent = "/",
  out: Record<string, RouteLoader> = {},
  depth = 0,
): Record<string, RouteLoader> {
  if (depth > 12) return out;
  Children.forEach(tree, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as {
      path?: string;
      index?: boolean;
      element?: ReactNode;
      children?: ReactNode;
    };
    // Compared by identity: function names do not survive minification.
    const isRoute = child.type === Route;
    if (!isRoute) {
      // Fragments and other wrappers inside <Routes>: look through them.
      collectRouteLoaders(props.children, parent, out, depth + 1);
      return;
    }
    const here =
      typeof props.path === "string" ? joinPath(parent, props.path) : parent;
    if ((props.path !== undefined || props.index) && here !== "*" && !here.endsWith("*")) {
      const loader = findPreload(props.element);
      const key = here.length > 1 ? here.replace(/\/+$/, "") : here;
      if (loader && !out[key]) out[key] = loader;
    }
    collectRouteLoaders(props.children, here, out, depth + 1);
  });
  return out;
}

/**
 * The route a link points at, without its query, hash or trailing slash, and
 * without the market prefix a link may carry. Returns null for anything we do
 * not warm, so the caller can stay quiet about links we ignore.
 */
export function routeKey(href: string): string | null {
  if (!href) return null;
  const path = href.split("#")[0].split("?")[0];
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return trimmed;
}

function findLoader(key: string): [string, RouteLoader] | null {
  const candidates = [key];
  const stripped = normalize(key);
  if (stripped && stripped !== key) candidates.push(stripped);
  for (const path of candidates) {
    if (ROUTE_LOADERS[path]) return [path, ROUTE_LOADERS[path]];
    if (registered[path]) return [path, registered[path]];
    for (const pattern of registeredPatterns) {
      if (matchPath({ path: pattern, end: true }, path)) {
        return [pattern, registered[pattern]];
      }
    }
  }
  return null;
}

/**
 * Start the download for the screen a link points at. Returns whether a warm
 * was started, which is what the tests assert on.
 */
export function preloadRoute(
  href: string,
  loaders?: Record<string, RouteLoader>,
): boolean {
  const key = routeKey(href);
  if (!key) return false;
  const found: [string, RouteLoader] | null = loaders
    ? loaders[key]
      ? [key, loaders[key]]
      : null
    : findLoader(key);
  if (!found) return false;
  // Remembered by route pattern: two listings share one page download.
  const [warmKey, loader] = found;
  if (warmed.has(warmKey)) return false;
  warmed.add(warmKey);
  void loader().catch(() => {
    // Forgetting the failure lets the next hover try again.
    warmed.delete(warmKey);
  });
  return true;
}

/** Test seam: forget what has been warmed and the registered route table. */
export function resetPreloadedRoutes() {
  warmed.clear();
  registered = {};
  registeredPatterns = [];
  normalize = (path) => path;
}

/** Pages warmed from the navigation without anyone pointing at them. */
export const IDLE_WARM_LIMIT = 6;

function constrainedConnection(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!connection) return false;
  if (connection.saveData) return true;
  return /(^|-)2g$/.test(connection.effectiveType ?? "");
}

/**
 * Warms the pages the site navigation links to, first links first. Phones have
 * no hover, so this is how the next tap finds its page already downloaded.
 * Returns how many downloads were started.
 */
export function warmNavigationLinks(
  root: ParentNode = document,
  limit = IDLE_WARM_LIMIT,
  alreadyWarmed = 0,
): number {
  if (constrainedConnection()) return 0;
  if (alreadyWarmed >= IDLE_WARM_LIMIT) return 0;
  limit = Math.min(limit, IDLE_WARM_LIMIT - alreadyWarmed);
  let started = 0;
  const seen = new Set<string>();
  const anchors = root.querySelectorAll<HTMLAnchorElement>(
    "nav a[href], [data-prefetch-nav] a[href]",
  );
  for (const anchor of Array.from(anchors)) {
    if (started >= limit) break;
    const href = anchor.getAttribute("href");
    if (!href || seen.has(href)) continue;
    seen.add(href);
    if (preloadRoute(href)) started += 1;
  }
  return started;
}

/** What counts as the visitor starting to use the page. */
const ENGAGEMENT_EVENTS = ["pointerdown", "touchstart", "scroll", "keydown"];

/**
 * Warms the navigation's first few pages, but only once the visitor has
 * started using the page, and then one page per idle moment.
 *
 * Every warmed page is downloaded and its code run, so warming straight after
 * load added over a second of busy main thread on a mid-range phone, exactly
 * when the first screen is trying to become responsive. Waiting for the first
 * touch, scroll or key press keeps that window clear, and one page per idle
 * callback keeps each slice short. Skipped on Data Saver and 2G.
 */
export function scheduleIdleNavigationWarm(delayMs = 1500): () => void {
  if (typeof window === "undefined") return () => {};
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  let timer = 0;
  let idle = 0;
  let stopped = false;
  let warmedCount = 0;
  const step = () => {
    idle = 0;
    if (stopped || warmedCount >= IDLE_WARM_LIMIT) return;
    if (warmNavigationLinks(document, 1, warmedCount) === 0) return;
    warmedCount += 1;
    queue();
  };
  const queue = () => {
    if (stopped) return;
    if (w.requestIdleCallback) idle = w.requestIdleCallback(step);
    else timer = window.setTimeout(step, 200);
  };
  const engage = () => {
    for (const type of ENGAGEMENT_EVENTS) window.removeEventListener(type, engage, true);
    timer = window.setTimeout(queue, delayMs);
  };
  for (const type of ENGAGEMENT_EVENTS)
    window.addEventListener(type, engage, { capture: true, passive: true });
  return () => {
    stopped = true;
    for (const type of ENGAGEMENT_EVENTS) window.removeEventListener(type, engage, true);
    window.clearTimeout(timer);
    if (idle && w.cancelIdleCallback) w.cancelIdleCallback(idle);
  };
}

function hrefOf(target: EventTarget | null): string | null {
  const element = target as Element | null;
  if (!element || typeof element.closest !== "function") return null;
  const anchor = element.closest("a[href]");
  return anchor?.getAttribute("href") ?? null;
}

/**
 * Listen once for the visitor's intent to open a page: a pointer resting on a
 * link, a finger touching one, or a keyboard focus landing on one. Returns the
 * cleanup, so the listeners go when the layout unmounts.
 */
export function installRoutePrefetch(
  loaders?: Record<string, RouteLoader>,
): () => void {
  if (typeof document === "undefined") return () => {};
  const warm = (event: Event) => {
    const href = hrefOf(event.target);
    if (href) preloadRoute(href, loaders);
  };
  document.addEventListener("pointerover", warm, { passive: true });
  document.addEventListener("touchstart", warm, { passive: true });
  document.addEventListener("focusin", warm, true);
  return () => {
    document.removeEventListener("pointerover", warm);
    document.removeEventListener("touchstart", warm);
    document.removeEventListener("focusin", warm, true);
  };
}
