/**
 * Behaviour: a keyboard or screen reader visitor on their first visit meets
 * the welcome dialog and cannot wander into the homepage hidden behind it.
 * Regression for the 2027-01 audit: Tab moved into the menu behind the
 * overlay, and the overlay added a second <main> and <footer> to the page.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EntryExperience from "../EntryExperience";

function HomepageWithWelcome({ onComplete }: { onComplete: () => void }) {
  return (
    <>
      <EntryExperience onComplete={onComplete} />
      <div data-testid="page">
        <header>
          <nav aria-label="Primary">
            <a href="/calculators">Calculators</a>
            <a href="/pricing">Pricing</a>
          </nav>
        </header>
        <main>
          <h1>Every trade. Every cost.</h1>
          <button type="button">Start estimating</button>
        </main>
        <footer>Site footer</footer>
      </div>
    </>
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe("Welcome dialog — keyboard and screen reader visitor", () => {
  it("keeps Tab and Shift+Tab on the Explore button", async () => {
    const user = userEvent.setup();
    render(<HomepageWithWelcome onComplete={() => {}} />);
    const cta = screen.getByTestId("entry-cta");
    for (const combo of ["{Tab}", "{Tab}", "{Shift>}{Tab}{/Shift}", "{Tab}"]) {
      await user.keyboard(combo);
      expect(document.activeElement).toBe(cta);
    }
  });

  it("makes the homepage behind it inert and hidden from the reading cursor", () => {
    render(<HomepageWithWelcome onComplete={() => {}} />);
    const page = screen.getByTestId("page");
    expect(page.hasAttribute("inert")).toBe(true);
    expect(page.getAttribute("aria-hidden")).toBe("true");
    // The dialog itself stays reachable.
    const dialog = screen.getByRole("dialog", { name: /welcome to frelux/i });
    expect(dialog.hasAttribute("inert")).toBe(false);
    expect(dialog.closest("[aria-hidden='true']")).toBeNull();
  });

  it("never lets a control behind the dialog take focus", () => {
    render(<HomepageWithWelcome onComplete={() => {}} />);
    const outside = screen.getByText("Start estimating", { selector: "button" });
    act(() => outside.focus());
    expect(document.activeElement).not.toBe(outside);
  });

  it("pulls focus back to the dialog if something outside still gets it", () => {
    // A node added after the dialog opened is not yet inert (e.g. a toast).
    render(<HomepageWithWelcome onComplete={() => {}} />);
    const late = document.createElement("button");
    late.textContent = "Late toast";
    document.body.appendChild(late);
    act(() => late.focus());
    expect(document.activeElement).toBe(screen.getByTestId("entry-cta"));
    late.remove();
  });

  it("gives the homepage back, with focus free, once the visitor enters", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const { rerender } = render(<HomepageWithWelcome onComplete={onComplete} />);
    fireEvent.click(screen.getByTestId("entry-cta"));
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    // Parent unmounts the overlay after onComplete.
    rerender(
      <div data-testid="page">
        <main>
          <button type="button">Start estimating</button>
        </main>
      </div>,
    );
    const page = screen.getByTestId("page");
    expect(page.hasAttribute("inert")).toBe(false);
    expect(page.hasAttribute("aria-hidden")).toBe(false);
    const btn = screen.getByText("Start estimating");
    act(() => btn.focus());
    expect(document.activeElement).toBe(btn);
  });

  it("restores an aria-hidden value the page already had", () => {
    const { unmount } = render(
      <>
        <EntryExperience onComplete={() => {}} />
        <div data-testid="already" aria-hidden="false" />
      </>,
    );
    expect(screen.getByTestId("already").getAttribute("aria-hidden")).toBe("true");
    const el = screen.getByTestId("already");
    unmount();
    expect(el.getAttribute("aria-hidden")).toBe("false");
  });

  it("adds no second main or footer landmark to the page", () => {
    render(<HomepageWithWelcome onComplete={() => {}} />);
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(document.querySelectorAll("footer")).toHaveLength(1);
  });

  it("treats the background picture as decoration", () => {
    render(<EntryExperience onComplete={() => {}} />);
    const bg = document.querySelector('img[src="/assets/entry/entry-bg.jpg"]')!;
    expect(bg.getAttribute("alt")).toBe("");
  });
});
