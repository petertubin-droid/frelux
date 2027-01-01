/**
 * Audit item 19: wide tables in sideways-scrolling boxes could not be reached
 * or scrolled from the keyboard on 14 pages. A box that really scrolls and
 * holds nothing focusable becomes a named Tab stop; one that fits, or that
 * already holds a link or button, is left alone.
 */
import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef } from "react";
import { axe } from "jest-axe";
import {
  syncScrollableRegions,
  useScrollableRegionsFocusable,
} from "@/lib/a11y/scrollable-regions";

function size(el: HTMLElement, scrollWidth: number, clientWidth: number) {
  Object.defineProperty(el, "scrollWidth", {
    configurable: true,
    value: scrollWidth,
  });
  Object.defineProperty(el, "clientWidth", {
    configurable: true,
    value: clientWidth,
  });
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: 100 });
  Object.defineProperty(el, "clientHeight", { configurable: true, value: 100 });
}

function Page({ withLink = false }: { withLink?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollableRegionsFocusable(() => ref.current);
  return (
    <div ref={ref}>
      <button type="button">Before</button>
      <div className="overflow-x-auto" data-testid="box">
        <table>
          <caption>Timber sizes</caption>
          <tbody>
            <tr>
              <td>50 × 100</td>
              <td>{withLink ? <a href="/x">Price</a> : "Price"}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const frame = () =>
  act(
    () => new Promise((resolve) => requestAnimationFrame(() => resolve(null))),
  );

describe("sideways-scrolling tables are reachable by keyboard", () => {
  it("Tab reaches a wide table, announced by its caption", async () => {
    render(<Page />);
    size(screen.getByTestId("box"), 900, 300);
    syncScrollableRegions(document);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
    await user.tab();
    const region = screen.getByRole("region", { name: "Timber sizes" });
    expect(region).toHaveFocus();
    expect(region).toBe(screen.getByTestId("box"));
    const results = await axe(document.body, {
      runOnly: ["scrollable-region-focusable", "aria-allowed-role"],
    });
    expect(results.violations).toEqual([]);
  });

  it("the layout hook applies it after the page renders", async () => {
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollWidth",
    );
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get() {
        return (this as HTMLElement).dataset.testid === "box" ? 900 : 0;
      },
    });
    try {
      render(<Page />);
      await frame();
      expect(screen.getByTestId("box")).toHaveAttribute("tabindex", "0");
    } finally {
      if (original)
        Object.defineProperty(HTMLElement.prototype, "scrollWidth", original);
      else
        delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth;
    }
  });

  it("a table that fits is not an extra Tab stop", () => {
    render(<Page />);
    size(screen.getByTestId("box"), 300, 300);
    syncScrollableRegions(document);
    expect(screen.getByTestId("box")).not.toHaveAttribute("tabindex");
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("a box with a link inside is already reachable and left alone", () => {
    render(<Page withLink />);
    size(screen.getByTestId("box"), 900, 300);
    syncScrollableRegions(document);
    expect(screen.getByTestId("box")).not.toHaveAttribute("tabindex");
  });

  it("when the window widens and the table fits, the Tab stop goes away", () => {
    render(<Page />);
    const box = screen.getByTestId("box");
    size(box, 900, 300);
    syncScrollableRegions(document);
    expect(box).toHaveAttribute("tabindex", "0");
    size(box, 900, 900);
    syncScrollableRegions(document);
    expect(box).not.toHaveAttribute("tabindex");
    expect(box).not.toHaveAttribute("role");
    expect(box).not.toHaveAttribute("aria-label");
  });

  it("keeps a name and role the page already gave the box", () => {
    render(<Page />);
    const box = screen.getByTestId("box");
    box.setAttribute("aria-label", "Bar schedule");
    size(box, 900, 300);
    syncScrollableRegions(document);
    size(box, 300, 300);
    syncScrollableRegions(document);
    expect(box).toHaveAttribute("aria-label", "Bar schedule");
  });
});
