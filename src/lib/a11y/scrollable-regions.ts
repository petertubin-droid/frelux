/**
 * Keyboard access to sideways-scrolling tables and panels (audit item 19).
 *
 * A wide table in an `overflow-x-auto` box can only be scrolled with a mouse
 * or finger unless something inside it can take focus. This finds boxes that
 * really scroll and hold nothing focusable, and makes each one a named,
 * focusable region, so a keyboard user can Tab to it and use the arrow keys.
 * Boxes that stop scrolling (a wider window) are put back as they were.
 */
import { useEffect } from "react";

const MARK = "data-frelux-scroll-focus";
const CANDIDATES =
  '[class*="overflow-x-auto"],[class*="overflow-auto"],[class*="overflow-x-scroll"],[class*="overflow-scroll"]';
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"],summary';

function scrolls(el: HTMLElement): boolean {
  return (
    el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
  );
}

function nameFor(el: HTMLElement): string {
  const caption = el.querySelector("caption")?.textContent?.trim();
  if (caption) return caption;
  const label = el
    .querySelector("table[aria-label]")
    ?.getAttribute("aria-label")
    ?.trim();
  if (label) return label;
  return el.querySelector("table") ? "Scrollable table" : "Scrollable content";
}

/** One pass over `root`; returns how many boxes were made focusable. */
export function syncScrollableRegions(root: ParentNode = document): number {
  let made = 0;
  for (const el of root.querySelectorAll<HTMLElement>(CANDIDATES)) {
    const ours = el.hasAttribute(MARK);
    const needs =
      scrolls(el) &&
      (ours || (!el.hasAttribute("tabindex") && !el.querySelector(FOCUSABLE)));
    if (needs && !ours) {
      el.setAttribute(MARK, "");
      el.setAttribute("tabindex", "0");
      if (!el.hasAttribute("role")) {
        el.setAttribute("role", "region");
        el.setAttribute(`${MARK}-role`, "");
      }
      if (
        !el.hasAttribute("aria-label") &&
        !el.hasAttribute("aria-labelledby")
      ) {
        el.setAttribute("aria-label", nameFor(el));
        el.setAttribute(`${MARK}-label`, "");
      }
      made += 1;
    } else if (!needs && ours) {
      el.removeAttribute(MARK);
      el.removeAttribute("tabindex");
      if (el.hasAttribute(`${MARK}-role`)) {
        el.removeAttribute("role");
        el.removeAttribute(`${MARK}-role`);
      }
      if (el.hasAttribute(`${MARK}-label`)) {
        el.removeAttribute("aria-label");
        el.removeAttribute(`${MARK}-label`);
      }
    }
  }
  return made;
}

/** Keeps scrolling boxes under `getRoot()` reachable by keyboard. */
export function useScrollableRegionsFocusable(
  getRoot: () => HTMLElement | null,
  deps: unknown[] = [],
): void {
  useEffect(() => {
    const root = getRoot();
    if (!root || typeof window === "undefined") return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncScrollableRegions(root);
      });
    };
    schedule();
    const observer =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(schedule);
    observer?.observe(root, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
