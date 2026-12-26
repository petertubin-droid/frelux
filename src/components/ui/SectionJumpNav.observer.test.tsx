/**
 * One observer for the page, not one per redraw (2026-12-25). Pages pass the
 * section list inline, a new array each render; Plan Studio redraws on every
 * letter typed, and each redraw built a fresh IntersectionObserver.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import SectionJumpNav from "./SectionJumpNav";

let created = 0;
beforeEach(() => {
  created = 0;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor() {
        created += 1;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const Page = ({ withLate = false }: { withLate?: boolean }) => (
  <div>
    <SectionJumpNav
      sections={[
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ]}
    />
    <section id="a" />
    {withLate && <section id="b" />}
  </div>
);

describe("SectionJumpNav observer", () => {
  it("keeps one observer while the page redraws with the same sections", () => {
    const { rerender } = render(<Page withLate />);
    expect(created).toBe(1);
    for (let i = 0; i < 5; i++) rerender(<Page withLate />);
    expect(created).toBe(1);
  });

  it("still finds a section that appears after the first draw", () => {
    const { rerender } = render(<Page />);
    const before = created;
    rerender(<Page withLate />);
    // Looked for again once the section is there.
    expect(created).toBeGreaterThan(before);
    rerender(<Page withLate />);
    const settled = created;
    // Found: further redraws leave the observer alone.
    for (let i = 0; i < 5; i++) rerender(<Page withLate />);
    expect(created).toBe(settled);
  });
});
