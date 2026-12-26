/**
 * The head is written when what it says changes, not on every redraw
 * (2026-12-25). Pages pass useSeo a new object literal each render; Plan
 * Studio redraws on every letter typed, and each redraw rewrote the head.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { useSeo } from "./seo";

function Page({ title, tick }: { title: string; tick: number }) {
  useSeo({ title, description: `About ${title}`, canonicalPath: "/x" });
  return <p>{tick}</p>;
}

beforeEach(() => {
  window.history.pushState({}, "", "/a-route-with-its-own-meta");
});

describe("useSeo on a page that redraws", () => {
  it("leaves the head alone when the page redraws with the same content", async () => {
    const { rerender } = render(<Page title="Plan Studio" tick={0} />);
    expect(document.title).toMatch(/Plan Studio/);
    // Let the listing-copy lookup that follows the first write finish.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const head = new MutationObserver(() => {});
    head.observe(document.head, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    for (let tick = 1; tick <= 5; tick++) {
      rerender(<Page title="Plan Studio" tick={tick} />);
    }
    expect(head.takeRecords()).toEqual([]);
    head.disconnect();
  });

  it("writes the head again when the content changes", () => {
    const { rerender } = render(<Page title="Plan Studio" tick={0} />);
    rerender(<Page title="Room Planner" tick={1} />);
    expect(document.title).toMatch(/Room Planner/);
    expect(
      document
        .querySelector('meta[name="description"]')
        ?.getAttribute("content"),
    ).toBe("About Room Planner");
  });
});
