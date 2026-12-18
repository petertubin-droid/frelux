/**
 * The board's viewport state: how big the screen is, which way it is turned, and
 * whether the board has taken the screen.
 *
 * Everything here degrades rather than throwing, because a cosmetic framing must
 * never blank the page: no matchMedia (a test, an old browser) means "not
 * landscape", and no Fullscreen API (iOS Safari) means the board takes the
 * screen with CSS instead, which `boardFrameClass` already does.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { canUseLandscape, isRotatedPhone, type Viewport } from "./board-view";

/**
 * How far the page's own display scale has zoomed the layout out.
 *
 * On a phone, index.html widens the layout viewport (`width=488,
 * initial-scale=0.8` on a 390 px phone) so the site reads smaller. innerWidth
 * then reports the widened layout, not the screen: a phone turned on its side
 * at 844 px reads as 1,055 px, which is past the desktop line, and the board
 * was framed as a desktop sheet on a rotated phone. Multiplying back by the
 * meta tag's initial-scale gives the screen the visitor is actually holding.
 * Pinch zoom is not in the meta tag, so it does not move the answer.
 */
export function displayScaleFactor(content: string | null | undefined): number {
  if (!content || content.trim().startsWith("width=device-width")) return 1;
  const match = /initial-scale\s*=\s*([\d.]+)/.exec(content);
  const scale = match ? Number(match[1]) : NaN;
  return Number.isFinite(scale) && scale > 0 && scale <= 1 ? scale : 1;
}

function readViewport(): Viewport {
  if (typeof window === "undefined") return { width: 1280, height: 800, touch: false };
  const meta =
    typeof document === "undefined"
      ? null
      : document.querySelector('meta[name="viewport"]');
  const scale = displayScaleFactor(meta?.getAttribute("content"));
  return {
    width: Math.round(window.innerWidth * scale),
    height: Math.round(window.innerHeight * scale),
    touch:
      typeof window.matchMedia === "function"
        ? window.matchMedia("(pointer: coarse)").matches
        : false,
  };
}

export interface BoardView {
  viewport: Viewport;
  /** The phone is on its side and the board is taking the whole height. */
  landscape: boolean;
  /** The reader pressed the screen button, whichever way it was implemented. */
  fullscreen: boolean;
  /** True when the screen button is done with CSS, not the Fullscreen API. */
  cssFullscreen: boolean;
  /** Take the screen, or give it back. */
  toggleFullscreen: () => Promise<void>;
  /**
   * On an upright phone, force landscape (a preview). On a rotated phone, hand
   * the screen back to the page, or take it again.
   */
  toggleLandscape: () => void;
  /** This screen is a phone, so the landscape control is offered. */
  canLandscape: boolean;
  landscapeForced: boolean;
  /** The element the Fullscreen API is asked for. */
  frameRef: React.MutableRefObject<HTMLDivElement | null>;
}

export function useBoardView(): BoardView {
  const [viewport, setViewport] = useState<Viewport>(readViewport);
  const [fullscreen, setFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [landscapeForced, setLandscapeForced] = useState(false);
  // A rotated phone takes the screen on its own; the reader can give it back
  // to reach the drawer, until the phone is turned upright again.
  const [rotatedDismissed, setRotatedDismissed] = useState(false);
  const rotated = isRotatedPhone(viewport);
  useEffect(() => {
    if (!rotated) setRotatedDismissed(false);
  }, [rotated]);
  const frameRef = useRef<HTMLDivElement | null>(null) as React.MutableRefObject<HTMLDivElement | null>;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setViewport(readViewport());
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onChange = () => {
      const active = Boolean(document.fullscreenElement);
      setFullscreen(active);
      // The API took the screen, so the CSS fallback must let go of it.
      if (active) setCssFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const element = frameRef.current;
    const doc = typeof document === "undefined" ? null : document;
    const canUseApi = Boolean(doc?.fullscreenEnabled && element && element.requestFullscreen);

    if (canUseApi && doc && element) {
      try {
        if (doc.fullscreenElement) {
          await doc.exitFullscreen();
          setFullscreen(false);
        } else {
          await element.requestFullscreen();
          setFullscreen(true);
        }
        return;
      } catch {
        // A refused request is not a broken page: fall through to CSS.
      }
    }
    setCssFullscreen((current) => {
      const next = !current;
      setFullscreen(next);
      return next;
    });
  }, []);

  const toggleLandscape = useCallback(() => {
    if (rotated) {
      const showing = landscapeForced || !rotatedDismissed;
      // Giving the screen back also drops a preview asked for while upright.
      if (showing) setLandscapeForced(false);
      setRotatedDismissed(showing);
      return;
    }
    setLandscapeForced((current) => !current);
  }, [rotated, landscapeForced, rotatedDismissed]);

  return {
    viewport,
    landscape: landscapeForced || (rotated && !rotatedDismissed),
    canLandscape: canUseLandscape(viewport),
    fullscreen: fullscreen || cssFullscreen,
    cssFullscreen,
    toggleFullscreen,
    toggleLandscape,
    landscapeForced,
    frameRef,
  };
}
