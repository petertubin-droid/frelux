/**
 * Behaviour: the first-visit tour is announced and operated as a dialog.
 *
 * Before 2027-01-02 it was a loose card over a dimmed page: no dialog role,
 * its title an h3 outside any landmark, focus left behind on the page, the
 * dim layer a focusable "button", and no Escape. A screen-reader user heard
 * nothing when it opened and could Tab into the covered page.
 */
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { OnboardingTour } from "@/components/ui/OnboardingTour";
import { TOUR_STEPS } from "@/lib/onboarding";

async function openTour(onComplete = vi.fn()) {
  const outside = document.createElement("button");
  outside.textContent = "Page button";
  document.body.appendChild(outside);
  outside.focus();
  const view = render(<OnboardingTour onComplete={onComplete} />);
  // The card positions itself after the target scrolls into view.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 400));
  });
  return { ...view, outside, onComplete };
}

describe("onboarding tour for screen reader and keyboard users", () => {
  it("is a modal dialog named by its step title and described by its text", async () => {
    await openTour();
    const dialog = screen.getByRole("dialog", { name: TOUR_STEPS[0].title });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription(TOUR_STEPS[0].description);
    expect(
      screen.getByRole("heading", { level: 2, name: TOUR_STEPS[0].title }),
    ).toBeInTheDocument();
  });

  it("moves focus into the dialog, to the step's main action", async () => {
    await openTour();
    const dialog = screen.getByRole("dialog");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.textContent).toMatch(
      TOUR_STEPS[0].cta || "Next",
    );
  });

  it("keeps Tab and Shift+Tab inside the dialog", async () => {
    await openTour();
    const dialog = screen.getByRole("dialog");
    const buttons = Array.from(
      dialog.querySelectorAll<HTMLButtonElement>("button:not([disabled])"),
    );
    const last = buttons[buttons.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(buttons[0], { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("closes on Escape and gives focus back to where it was", async () => {
    const { onComplete, outside, unmount } = await openTour();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onComplete).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it("does not offer the dimmed backdrop as a second, unlabelled control", async () => {
    await openTour();
    expect(screen.queryByRole("button", { name: "Skip the tour" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Skip tour" }),
    ).toBeInTheDocument();
  });
});
