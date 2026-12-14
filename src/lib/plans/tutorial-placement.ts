/**
 * Where the Plan Studio tutorial points and where its card sits. Pure, so the
 * placement can be tested without a browser.
 */
import type { TutorialStep } from "@/content/plan-studio-tutorial";

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const CARD_WIDTH = 360;
const GAP = 14;
const EDGE = 12;
export const SPOTLIGHT_PAD = 6;

/** The first of a step's targets that is on the page and not hidden. */
export function findTutorialTarget(step: TutorialStep): {
  element: HTMLElement | null;
  primary: boolean;
} {
  for (let index = 0; index < step.targets.length; index += 1) {
    const element = document.querySelector<HTMLElement>(
      `[data-tutorial="${step.targets[index]}"]`,
    );
    if (element && !element.closest("[hidden]")) {
      return { element, primary: index === 0 };
    }
  }
  return { element: null, primary: false };
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function boxOf(element: HTMLElement | null): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Where the desktop card goes: beside the control if there is room, then below
 * it, then above it, and always inside the window.
 */
export function placeCard(
  target: Box | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number } {
  const clampTop = (top: number) =>
    Math.max(EDGE, Math.min(top, viewport.height - card.height - EDGE));
  const clampLeft = (left: number) =>
    Math.max(EDGE, Math.min(left, viewport.width - card.width - EDGE));
  if (!target) {
    return {
      top: clampTop((viewport.height - card.height) / 2),
      left: clampLeft((viewport.width - card.width) / 2),
    };
  }
  const right = target.left + target.width + GAP;
  if (right + card.width + EDGE <= viewport.width) {
    return { top: clampTop(target.top), left: right };
  }
  const left = target.left - GAP - card.width;
  if (left >= EDGE) {
    return { top: clampTop(target.top), left };
  }
  const below = target.top + target.height + GAP;
  if (below + card.height + EDGE <= viewport.height) {
    return { top: below, left: clampLeft(target.left) };
  }
  const above = target.top - GAP - card.height;
  if (above >= EDGE) {
    return { top: above, left: clampLeft(target.left) };
  }
  // A control taller and wider than the window (the board on a tall setting):
  // the card sits in its lower right corner, over the drawing's margin.
  return {
    top: clampTop(viewport.height - card.height - EDGE),
    left: clampLeft(viewport.width - card.width - EDGE),
  };
}
