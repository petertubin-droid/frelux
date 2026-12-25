import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";

function renderHeader(props: Parameters<typeof PageHeader>[0]) {
  return render(
    <MemoryRouter>
      <PageHeader {...props} />
    </MemoryRouter>,
  );
}

describe("PageHeader", () => {
  it("renders title", () => {
    renderHeader({ title: "My Page" });
    // The title is split into per-word spans for the stagger reveal, so
    // match on the heading's accessible name instead of a single text node.
    expect(screen.getByRole("heading", { name: /my page/i })).toBeTruthy();
  });

  it("renders subtitle when provided", () => {
    renderHeader({ title: "My Page", subtitle: "A description" });
    expect(screen.getByText("A description")).toBeTruthy();
  });

  it("renders eyebrow when provided", () => {
    renderHeader({ title: "My Page", eyebrow: "Section" });
    expect(screen.getByText("Section")).toBeTruthy();
  });

  it("renders back link when backTo provided", () => {
    renderHeader({ title: "My Page", backTo: "/home", backLabel: "Home" });
    const link = screen.getByText("Home");
    expect(link.closest("a")?.getAttribute("href")).toBe("/home");
  });

  it("uses default Back label when backLabel not provided", () => {
    renderHeader({ title: "My Page", backTo: "/home" });
    expect(screen.getByText("Back")).toBeTruthy();
  });

  it("renders breadcrumbs when provided", () => {
    renderHeader({
      title: "My Page",
      breadcrumbs: [
        { label: "Home", path: "/" },
        { label: "Section", path: "/s" },
        { label: "Current" },
      ],
    });
    expect(screen.getByText("Home")).toBeTruthy();
    expect(screen.getByText("Section")).toBeTruthy();
    expect(screen.getByText("Current")).toBeTruthy();
  });

  it("renders actions when provided", () => {
    renderHeader({ title: "My Page", actions: <button>Click me</button> });
    expect(screen.getByText("Click me")).toBeTruthy();
  });

  it("does not render back link when backTo not provided", () => {
    renderHeader({ title: "My Page" });
    expect(screen.queryByText("Back")).toBeNull();
  });

  it("shows an accessible methodology link only when requested", () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={["/paint-calculator"]}>
        <PageHeader title="Paint Calculator" methodologyLink />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", {
      name: /jump to calculation methodology/i,
    });
    expect(link.getAttribute("href")).toBe(
      "/paint-calculator#calculation-methodology",
    );
    rerender(
      <MemoryRouter initialEntries={["/paint-calculator"]}>
        <PageHeader title="Paint Calculator" />
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole("link", { name: /jump to calculation methodology/i }),
    ).toBeNull();
  });

  it("supports a compact, task-first tool header", () => {
    const { container } = renderHeader({
      title: "Paint Calculator",
      variant: "tool",
    });
    expect(
      container.querySelector('[data-header-variant="tool"]'),
    ).toBeTruthy();
    expect(
      container.querySelector("[data-header-variant=tool] .max-w-6xl"),
    ).toBeTruthy();
  });

  it("supports a wide data-page header", () => {
    const { container } = renderHeader({
      title: "Material Prices",
      variant: "data",
    });
    expect(
      container.querySelector('[data-header-variant="data"]'),
    ).toBeTruthy();
    expect(
      container.querySelector("[data-header-variant=data] .max-w-7xl"),
    ).toBeTruthy();
  });
});

// 2026-12-25: the header's endless decorative motion kept being restyled and
// repainted after it scrolled away, under every drag in Plan Studio.
describe("PageHeader motion off screen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pauses its motion while off screen and resumes it when back", () => {
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const { container, unmount } = renderHeader({ title: "My Page" });
    const root = container.querySelector(
      "[data-header-variant]",
    ) as HTMLElement;
    report([{ isIntersecting: false }]);
    expect(root.dataset.motion).toBe("paused");
    expect(root.querySelector(".hero-shimmer-line")).not.toBeNull();
    report([{ isIntersecting: true }]);
    expect(root.dataset.motion).toBe("on");
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("pauses the drifting orbs, the light sweep and the pulse in CSS", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync("src/index.css", "utf8");
    const rule = css.match(/([^}]*)\{\s*animation-play-state: paused;\s*\}/);
    expect(rule).not.toBeNull();
    for (const name of [
      ".animate-float-slow",
      ".animate-float-slower",
      ".hero-shimmer-line",
      ".animate-pulse",
    ]) {
      expect(rule![1]).toContain(`[data-motion="paused"] ${name}`);
    }
  });
});
