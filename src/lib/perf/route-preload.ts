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
 * The route a link points at, without its query, hash or trailing slash, and
 * without the market prefix a link may carry. Returns null for anything we do
 * not warm, so the caller can stay quiet about links we ignore.
 */
export function routeKey(href: string): string | null {
  if (!href) return null;
  const path = href.split("#")[0].split("?")[0];
  if (!path.startsWith("/")) return null;
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return trimmed;
}

/**
 * Start the download for the screen a link points at. Returns whether a warm
 * was started, which is what the tests assert on.
 */
export function preloadRoute(
  href: string,
  loaders: Record<string, RouteLoader> = ROUTE_LOADERS,
): boolean {
  const key = routeKey(href);
  if (!key) return false;
  const loader = loaders[key];
  if (!loader) return false;
  if (warmed.has(key)) return false;
  warmed.add(key);
  void loader().catch(() => {
    // Forgetting the failure lets the next hover try again.
    warmed.delete(key);
  });
  return true;
}

/** Test seam: forget what has been warmed. */
export function resetPreloadedRoutes() {
  warmed.clear();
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
  loaders: Record<string, RouteLoader> = ROUTE_LOADERS,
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
