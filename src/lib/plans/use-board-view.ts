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

import { isRotatedPhone, type Viewport } from "./board-view";

function readViewport(): Viewport {
  if (typeof window === "undefined") return { width: 1280, height: 800, touch: false };
  return {
    width: window.innerWidth,
    height: window.innerHeight,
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
  /** Force landscape on a phone that has not been rotated (a preview). */
  toggleLandscape: () => void;
  landscapeForced: boolean;
  /** The element the Fullscreen API is asked for. */
  frameRef: React.MutableRefObject<HTMLDivElement | null>;
}

export function useBoardView(): BoardView {
  const [viewport, setViewport] = useState<Viewport>(readViewport);
  const [fullscreen, setFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [landscapeForced, setLandscapeForced] = useState(false);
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
    setLandscapeForced((current) => !current);
  }, []);

  return {
    viewport,
    landscape: landscapeForced || isRotatedPhone(viewport),
    fullscreen: fullscreen || cssFullscreen,
    cssFullscreen,
    toggleFullscreen,
    toggleLandscape,
    landscapeForced,
    frameRef,
  };
}
