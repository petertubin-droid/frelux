/**
 * Onboarding State
 * Tracks whether user has completed the first-visit tour.
 * Lightweight localStorage flag.
 */

const STORAGE_KEY = "frelux_onboarding_complete";

export function isOnboardingComplete(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function completeOnboarding(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "true");
  } catch {
    /* ignore */
  }
}

export function resetOnboarding(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Onboarding tour steps */
export interface TourStep {
  target: string; // CSS selector
  title: string;
  description: string;
  icon: string;
  cta?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="hero"]',
    title: "Welcome to FRELUX! 👋",
    description:
      "100+ construction calculators for structure, MEP and finishes, priced across 30+ markets. Let's take a quick 30-second tour.",
    icon: "🎉",
    cta: "Start tour",
  },
  {
    target: '[data-tour="calculators"]',
    title: "A Calculator for Every Trade",
    description:
      "Foundation concrete, rebar, blockwork, steel props, scaffolding, plumbing, electrical, tiling, POP and paint. Enter your dimensions and get quantities with the working shown.",
    icon: "🧮",
    cta: "Next",
  },
  {
    target: '[data-tour="colors"]',
    title: "Colour and Finish Previews",
    description:
      "Preview a colour on a surface before you buy the paint, and compare finishes side by side.",
    icon: "🎨",
    cta: "Next",
  },
  {
    target: '[data-tour="cost"]',
    title: "From Estimate to BOQ",
    description:
      "Turn quantities into a priced Bill of Quantities, export it as a document, and check it against a tamper-proof verified quote.",
    icon: "💰",
    cta: "Next",
  },
  {
    target: '[data-tour="ai"]',
    title: "AI That Counts What Arrived",
    description:
      "Count blocks, bags and tiles from a photo, or describe the job in a sentence and let the estimator pick the right calculator.",
    icon: "🤖",
    cta: "Next",
  },
  {
    target: '[data-tour="floating"]',
    title: "Quick Access",
    description:
      "Tap this button anytime to jump between calculators. You can also press Cmd+K (or Ctrl+K) for the command palette.",
    icon: "⚡",
    cta: "Got it!",
  },
];
