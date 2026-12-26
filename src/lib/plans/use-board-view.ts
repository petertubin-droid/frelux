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
import {
  autoWorkspaceFromMedia,
  resolveWorkspace,
  WORKSPACE_PREFERENCE_KEY,
  type WorkspacePreference,
} from "./studio-layout";

/** The screen opens the workspace on its own (see AUTO_WORKSPACE_QUERIES). */
function readAutoWorkspace(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return false;
  return autoWorkspaceFromMedia((query) => window.matchMedia(query).matches);
}

/** "off" when the visitor left the automatic workspace on this device. */
function readStoredPreference(): WorkspacePreference {
  try {
    return window.localStorage.getItem(WORKSPACE_PREFERENCE_KEY) === "off"
      ? "off"
      : null;
  } catch {
    return null;
  }
}

function storePreference(off: boolean) {
  try {
    if (off) window.localStorage.setItem(WORKSPACE_PREFERENCE_KEY, "off");
    else window.localStorage.removeItem(WORKSPACE_PREFERENCE_KEY);
  } catch {
    // Private mode: the choice holds for this visit only.
  }
}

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
  if (typeof window === "undefined")
    return { width: 1280, height: 800, touch: false };
  const meta =
    typeof document === "undefined"
      ? null
      : document.querySelector('meta[name="viewport"]');
  const scale = displayScaleFactor(meta?.getAttribute("content"));
  return {
    width: Math.round(window.innerWidth * scale),
    height: Math.round(window.innerHeight * scale),
    touch: (() => {
      try {
        return typeof window.matchMedia === "function"
          ? window.matchMedia("(pointer: coarse)").matches
          : false;
      } catch {
        return false;
      }
    })(),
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
  /**
   * The landscape workspace: the whole studio (tools, board and drawer) takes
   * the screen side by side, so every drawer section is in view with the board.
   */
  workspace: boolean;
  toggleWorkspace: () => void;
  /** The element the Fullscreen API is asked for. */
  frameRef: React.MutableRefObject<HTMLDivElement | null>;
}

export function useBoardView(): BoardView {
  const [viewport, setViewport] = useState<Viewport>(readViewport);
  const [fullscreen, setFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [landscapeForced, setLandscapeForced] = useState(false);
  // The workspace opens on its own on a desktop and on a touch screen held
  // landscape; the visitor's own choice, once made, wins.
  const [autoWorkspace, setAutoWorkspace] = useState(readAutoWorkspace);
  const [preference, setPreference] =
    useState<WorkspacePreference>(readStoredPreference);
  const workspace = resolveWorkspace(preference, autoWorkspace);
  const autoRef = useRef(autoWorkspace);
  autoRef.current = autoWorkspace;
  const setWorkspace = useCallback((next: boolean) => {
    setPreference(next ? "on" : "off");
    // Only leaving an automatic workspace is remembered: entering one by hand
    // on an upright phone must not open the next visit full screen.
    if (autoRef.current) storePreference(!next);
  }, []);
  // A rotated phone takes the screen on its own; the reader can give it back
  // to reach the drawer, until the phone is turned upright again.
  const [rotatedDismissed, setRotatedDismissed] = useState(false);
  const rotated = isRotatedPhone(viewport);
  useEffect(() => {
    if (!rotated) setRotatedDismissed(false);
  }, [rotated]);
  const frameRef = useRef<HTMLDivElement | null>(
    null,
  ) as React.MutableRefObject<HTMLDivElement | null>;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      setViewport(readViewport());
      setAutoWorkspace(readAutoWorkspace());
    };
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
    const canUseApi = Boolean(
      doc?.fullscreenEnabled && element && element.requestFullscreen,
    );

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

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const toggleWorkspace = useCallback(() => {
    setWorkspace(!workspaceRef.current);
  }, [setWorkspace]);

  // The workspace is a layer over the page: Escape leaves it, and the page
  // under it must not scroll while a finger drags across the board.
  useEffect(() => {
    if (!workspace || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      // Escape inside a text box or a dialog belongs to that control.
      // The workspace is itself a dialog, so only another dialog counts.
      if (
        target?.closest?.(
          "input, textarea, select, [role='dialog']:not([data-studio-window])",
        )
      )
        return;
      setWorkspace(false);
    };
    const root = document.documentElement;
    const previous = document.body.style.overflow;
    const previousRoot = root.style.overflow;
    document.body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      root.style.overflow = previousRoot;
      document.removeEventListener("keydown", onKey);
    };
  }, [workspace, setWorkspace]);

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
    // The workspace already gives the board the screen beside the drawer; the
    // board-only landscape layer would cover the drawer the visitor opened it for.
    landscape:
      !workspace && (landscapeForced || (rotated && !rotatedDismissed)),
    workspace,
    toggleWorkspace,
    canLandscape: canUseLandscape(viewport),
    fullscreen: fullscreen || cssFullscreen,
    cssFullscreen,
    toggleFullscreen,
    toggleLandscape,
    landscapeForced,
    frameRef,
  };
}
