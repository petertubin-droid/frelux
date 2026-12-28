import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/** A navigation that lands within this time shows no bar at all. */
export const SHOW_DELAY_MS = 120;
/** A navigation that never arrives (cancelled, failed) stops showing after this. */
export const MAX_VISIBLE_MS = 10_000;

/**
 * The in-app path a click on this element will open, or null when the click
 * is not a plain same-site navigation (new tab, download, other site, the page
 * already open, a hash jump).
 */
export function navigationTarget(
  event: MouseEvent,
  currentPath: string,
  origin = window.location.origin,
): string | null {
  // Not checked: defaultPrevented. The router's own <Link> cancels the
  // browser's navigation to run its own, so every in-app link click arrives
  // cancelled. Whether a navigation really started is read from the address
  // bar a moment later (see NavigationProgress).
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const target = event.target as Element | null;
  const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return null;
  if (anchor.hasAttribute("download")) return null;
  const rel = anchor.getAttribute("target");
  if (rel && rel !== "_self") return null;
  let url: URL;
  try {
    url = new URL(anchor.href, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  if (url.pathname === currentPath) return null;
  return url.pathname;
}

/**
 * A thin bar along the top of the screen while the next page is on its way.
 *
 * Pages stay on screen during a navigation until the next one is ready, so
 * the visitor needs a sign their tap registered. The bar only appears when the
 * wait is long enough to notice, and leaves the moment the new page commits.
 */
export function NavigationProgress() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const pathRef = useRef(location.pathname);
  const timers = useRef<{ show?: number; stop?: number }>({});

  const clear = () => {
    window.clearTimeout(timers.current.show);
    window.clearTimeout(timers.current.stop);
    timers.current = {};
    setVisible(false);
  };

  useEffect(() => {
    pathRef.current = location.pathname;
    clear();
  }, [location.pathname]);

  useEffect(() => {
    const start = () => {
      window.clearTimeout(timers.current.show);
      window.clearTimeout(timers.current.stop);
      timers.current.show = window.setTimeout(() => {
        // History changes as soon as the router navigates; the rendered
        // location only once the next page is ready. A gap means a wait.
        if (window.location.pathname !== pathRef.current) setVisible(true);
      }, SHOW_DELAY_MS);
      timers.current.stop = window.setTimeout(clear, MAX_VISIBLE_MS);
    };
    const onClick = (event: MouseEvent) => {
      if (navigationTarget(event, pathRef.current)) start();
    };
    const onPop = () => start();
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      window.clearTimeout(timers.current.show);
      window.clearTimeout(timers.current.stop);
    };
  }, []);

  if (!visible) return null;
  return (
    <div
      className="frelux-nav-progress"
      role="progressbar"
      aria-label="Loading page"
      aria-busy="true"
    />
  );
}
