import { labelInNameViolations } from "@/test/label-in-name";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AppRail from "./AppRail";
import { NAV_TOOL_GROUPS } from "@/config/tool-index";
import { readFileSync } from "node:fs";

// The rail reads auth for the app variant and i18n for labels; both are
// stubbed so the test stays about the navigation arrangement itself.
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, profile: null, signOut: vi.fn() }),
}));

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (value: string) => value, language: "en" }),
}));

const renderRail = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRail />
    </MemoryRouter>,
  );

/** The labelled column is what a first visit opens with, so this just renders. */
const openColumn = (path = "/") => renderRail(path);

describe("AppRail", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-rail");
  });

  it("renders every workspace as a destination", () => {
    renderRail();
    const nav = screen.getByRole("navigation", { name: "Site sections" });
    expect(nav).toBeInTheDocument();
    for (const label of [
      "Construction Tools",
      "Market Intelligence",
      "Colors & Design",
      "Services",
      "Projects",
      "Learn",
    ]) {
      expect(screen.getAllByLabelText(label).length).toBeGreaterThan(0);
    }
  });

  it("marks the current workspace for assistive technology", () => {
    renderRail("/");
    const link = screen
      .getAllByRole("link", { name: "Home" })
      .find((element) => element.getAttribute("aria-current") === "page");
    expect(link).toBeDefined();
  });

  it("opens with its destinations showing, not a column of symbols", async () => {
    renderRail();
    // A first visit shows the menu contents. It used to arrive collapsed, which
    // meant an unlabelled column of icons and a menu that only made sense after
    // clicking one of them.
    expect(document.documentElement.dataset.rail).toBe("expanded");
    expect(
      screen.getByRole("navigation", { name: "Home" }),
    ).toBeInTheDocument();

    // Collapsing is still available, and the choice is remembered.
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() => {
      expect(document.documentElement.dataset.rail).toBe("collapsed");
    });
    expect(window.localStorage.getItem("frelux.rail.collapsed")).toBe("1");

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    await waitFor(() => {
      expect(document.documentElement.dataset.rail).toBe("expanded");
    });
    expect(window.localStorage.getItem("frelux.rail.collapsed")).toBe("0");
  });

  it("shows the current workspace's destinations inline, without a overlay", async () => {
    openColumn("/paint-calculator");
    // The labelled column belongs to the workspace the visitor is in.
    const column = screen.getByRole("navigation", {
      name: "Construction Tools",
    });
    expect(column).toBeInTheDocument();
    expect(within(column).getByText("Paint Calculator")).toBeInTheDocument();
    expect(within(column).getByText("Home Owners")).toBeInTheDocument();
    // Nothing floats: the old bug came from a portalled panel over the page.
    expect(document.querySelector('[id^="rail-flyout-"]')).toBeNull();
    expect(document.querySelector(".fixed.inset-0")).toBeNull();
  });

  it("scrolls the column on its own, inside a fixed shell", async () => {
    openColumn("/paint-calculator");
    const column = screen.getByRole("navigation", {
      name: "Construction Tools",
    });
    expect(column.className).toContain("overflow-y-auto");
    expect(column.className).toContain("overscroll-contain");
  });

  it("asks the command palette to open instead of owning search", () => {
    renderRail();
    const dispatched: string[] = [];
    const listener = (event: Event) =>
      dispatched.push((event as KeyboardEvent).key);
    document.addEventListener("keydown", listener);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    document.removeEventListener("keydown", listener);
    expect(dispatched).toContain("k");
  });

  it("exposes every workspace, and every tool of the workspace you are in", async () => {
    openColumn("/paint-calculator");
    const workspaces = screen.getByRole("navigation", {
      name: "Site sections",
    });
    for (const label of [
      "Home",
      "Convert & Explore",
      "Plans & Studio",
      "Construction Tools",
      "Market Intelligence",
      "Colors & Design",
      "Services",
      "Projects",
      "Learn",
    ]) {
      expect(
        within(workspaces).getAllByLabelText(label).length,
      ).toBeGreaterThanOrEqual(1);
    }

    // Every destination of the current workspace is listed, not a subset.
    const { navWorkspaces } = await import("@/config/site");
    const tools =
      navWorkspaces.find((entry) => entry.label === "Construction Tools")
        ?.children ?? [];
    // Derived from the generated index rather than pinned, so adding a tool to
    // the catalogue cannot quietly leave the rail short of the menu.
    const expected = NAV_TOOL_GROUPS.reduce(
      (total, group) => total + group.tools.length,
      0,
    );
    expect(tools.length).toBe(expected);

    // The catalogue is grouped into foldable categories rather than one flat
    // wall of sixty links: every category heading is present with its count,
    // the category holding the current page is open, and the others are folded
    // until they are asked for.
    const column = screen.getByRole("navigation", {
      name: "Construction Tools",
    });
    for (const group of NAV_TOOL_GROUPS) {
      const heading = within(column).getByRole("button", {
        name: new RegExp(`^${group.label}`),
      });
      expect(heading).toHaveAttribute("aria-expanded");
      expect(heading.textContent).toContain(String(group.tools.length));
    }

    // Open a category that is not the current one and its tools appear.
    const folded = NAV_TOOL_GROUPS.find(
      (group) => !group.tools.some((tool) => tool.to === "/paint-calculator"),
    )!;
    const foldedHeading = within(column).getByRole("button", {
      name: new RegExp(`^${folded.label}`),
    });
    if (foldedHeading.getAttribute("aria-expanded") === "false") {
      expect(
        within(column).queryByText(folded.tools[0].label),
      ).not.toBeVisible();
      fireEvent.click(foldedHeading);
    }
    expect(within(column).getByText(folded.tools[0].label)).toBeVisible();
  });

  it("switches the column when another workspace is chosen", async () => {
    openColumn("/paint-calculator");
    expect(
      screen.getByRole("navigation", { name: "Construction Tools" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Market Intelligence"));
    await waitFor(() => {
      expect(
        screen.queryByRole("navigation", { name: "Construction Tools" }),
      ).toBeNull();
      expect(
        screen.getByRole("navigation", { name: "Market Intelligence" }),
      ).toBeInTheDocument();
    });
  });

  it("filters the active workspace's tool list", () => {
    openColumn("/paint-calculator");
    const filter = screen.getByRole("textbox", {
      name: "Filter Construction Tools",
    });
    fireEvent.change(filter, { target: { value: "paint" } });
    const column = screen.getByRole("navigation", {
      name: "Construction Tools",
    });
    expect(within(column).getByText("Paint Calculator")).toBeInTheDocument();
    expect(
      within(column).queryByText("Concrete Calculator"),
    ).not.toBeInTheDocument();
  });

  it("pins tools in local preferences and offers them in the pinned section", () => {
    openColumn("/paint-calculator");
    fireEvent.click(
      screen.getByRole("button", { name: "Pin tool: Paint Calculator" }),
    );
    expect(screen.getByText("Pinned")).toBeInTheDocument();
    expect(window.localStorage.getItem("frelux.rail.pinned")).toContain(
      "/paint-calculator",
    );
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
  });

  it("toggles the rail with the Cmd/Ctrl+B shortcut", async () => {
    renderRail();
    expect(document.documentElement.dataset.rail).toBe("expanded");
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    await waitFor(() =>
      expect(document.documentElement.dataset.rail).toBe("collapsed"),
    );
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    await waitFor(() =>
      expect(document.documentElement.dataset.rail).toBe("expanded"),
    );
  });

  it("exposes theme and market shortcuts in the utility dock", () => {
    renderRail();
    expect(
      screen.getByRole("button", { name: "Toggle theme" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Market and currency preferences/ }),
    ).toBeInTheDocument();
  });

  it("keeps the desktop-only contract the layouts depend on", () => {
    const { container } = renderRail();
    const rail = container.querySelector("aside");
    // Hidden below lg, flex at lg and up: tablets and phones keep the drawer.
    const classes = rail?.className ?? "";
    expect(classes).toContain("hidden");
    expect(classes).toContain("lg:flex");
    expect(classes).toContain("fixed");
    // The offset variable is the single source of layout truth, and a first
    // visit opens with the labels showing.
    expect(rail?.getAttribute("data-collapsed")).toBe("false");
  });

  it("exposes the rail brand as the site home link", () => {
    // Desktop hides the header brand, so this link is the only way home that
    // a desktop visitor or screen reader gets.
    renderRail();
    const brand = screen.getByRole("link", { name: /^FRELUX\b.*\bhome$/i });
    expect(brand).toHaveAttribute("href", "/");
  });

  it("shows the FRELUX logo artwork in the brand slot, not a letter", () => {
    renderRail();
    const brand = screen.getByRole("link", { name: /^FRELUX\b.*\bhome$/i });
    const mark = brand.querySelector("img");
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute("src")).toBe("/brand/frelux-mark.png");
    expect(brand.textContent).toContain("FRELUX");
    expect(brand.textContent?.trim()).not.toBe("F");
  });

  it("keeps the mark, without the wordmark, when collapsed", async () => {
    renderRail();
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    const brand = await screen.findByRole("link", { name: "FRELUX home" });
    await waitFor(() =>
      expect(brand.textContent ?? "").not.toContain("FRELUX"),
    );
    expect(
      brand.querySelector('img[src="/brand/frelux-mark.png"]'),
    ).not.toBeNull();
  });

  it("lists the workspaces on Home instead of an empty filter result", () => {
    renderRail("/");
    expect(screen.queryByText(/No tools match/)).toBeNull();
    const directory = screen.getByTestId("rail-directory");
    expect(
      within(directory).getByRole("link", { name: /Construction Tools/ }),
    ).toHaveAttribute("href", "/construction-tools");
  });

  it("routes the settings button to the single drawer", () => {
    renderRail();
    const opened = vi.fn();
    window.addEventListener("frelux:open-menu", opened);
    fireEvent.click(
      screen.getByRole("button", { name: "Settings and display" }),
    );
    window.removeEventListener("frelux:open-menu", opened);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("reopens the column from the current workspace icon instead of reloading the page", async () => {
    renderRail("/paint-calculator");
    // Fold it in first: the icon you are already on is then the shortest way
    // back to the section list.
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("navigation", { name: "Construction Tools" }),
      ).toBeNull(),
    );

    fireEvent.click(
      within(
        screen.getByRole("navigation", { name: "Site sections" }),
      ).getByLabelText("Construction Tools"),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("navigation", { name: "Construction Tools" }),
      ).toBeInTheDocument(),
    );
  });

  it("names each icon on hover while the labels are hidden", async () => {
    renderRail();
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() =>
      expect(document.documentElement.dataset.rail).toBe("collapsed"),
    );
    // The tip is inside the link, so a collapsed rail is never anonymous.
    const icons = within(
      screen.getByRole("navigation", { name: "Site sections" }),
    );
    expect(icons.getByLabelText("Home").textContent).toContain("Home");
    expect(icons.getByLabelText("Construction Tools").textContent).toContain(
      "Construction Tools",
    );
  });
});

describe("three layers: main menu, sub menu, page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-rail");
  });

  const layer = (name: "main" | "sub") =>
    document.querySelector<HTMLElement>(`[data-rail-layer="${name}"]`)!;

  it("stacks the main menu above the sub menu, opaque, so it covers the list as it slides", () => {
    renderRail("/paint-calculator");
    const main = layer("main");
    const sub = layer("sub");
    expect(main.className).toMatch(/\bz-20\b/);
    expect(sub.className).toMatch(/\bz-10\b/);
    // A see-through main menu would show the list sliding underneath it.
    expect(main.className).toMatch(/\bbg-card\b/);
    // The sub menu sits immediately right of the main menu.
    expect(sub.className).toContain("left-[4.5rem]");
    // And the rail clips the list while it is behind the main menu.
    expect(
      screen.getByRole("complementary", { name: "Primary navigation" })
        .className,
    ).toContain("overflow-hidden");
  });

  it("slides the sub menu behind the main menu instead of unmounting it", async () => {
    renderRail("/paint-calculator");
    const sub = layer("sub");
    expect(sub.dataset.open).toBe("true");
    expect(sub.className).toContain("translate-x-0");
    expect(sub.hasAttribute("inert")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() => expect(layer("sub").dataset.open).toBe("false"));
    // Same element, still mounted, so the slide has something to animate.
    expect(layer("sub")).toBe(sub);
    expect(sub.className).toContain("-translate-x-full");
    expect(sub.className).toContain("transition-[transform,opacity]");
    // Hidden from the keyboard and screen readers while it is behind.
    expect(sub.getAttribute("aria-hidden")).toBe("true");
    expect(sub.hasAttribute("inert")).toBe(true);
    expect(
      screen.queryByRole("navigation", { name: "Construction Tools" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    await waitFor(() => expect(sub.dataset.open).toBe("true"));
    expect(sub.hasAttribute("inert")).toBe(false);
    expect(sub.getAttribute("aria-hidden")).toBeNull();
  });

  it("ties the open/close button to the sub menu it slides", () => {
    renderRail();
    const toggle = screen.getByRole("button", { name: "Close navigation" });
    expect(toggle.getAttribute("aria-controls")).toBe("rail-submenu");
    expect(layer("sub").id).toBe("rail-submenu");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps a reduced-motion visitor's rail still", () => {
    renderRail();
    expect(layer("sub").className).toContain("motion-reduce:transition-none");
  });

  it("is the only desktop logo: the header no longer repeats it when folded", () => {
    // Regression (2026-12-22): the header brought back a wordmark whenever the
    // rail was folded, so the desktop showed the rail mark and a second logo.
    const navbar = readFileSync("src/components/layout/Navbar.tsx", "utf8");
    expect(navbar).not.toContain("header-brand-desktop");
    expect(navbar).not.toContain("[html[data-rail=collapsed]_&]:inline-flex");
  });
});

describe("page chrome clears the rail", () => {
  // Floating cards anchored bottom-left sat on top of the rail on desktop.
  it.each([
    "src/components/FeedbackBanner.tsx",
    "src/components/copilot/CopilotWidget.tsx",
  ])("%s offsets by the rail width on desktop", (file) => {
    expect(readFileSync(file, "utf8")).toContain(
      "lg:left-[calc(var(--rail-w)+1rem)]",
    );
  });

  it("slides the page and footer with the rail rather than jumping", () => {
    const layout = readFileSync("src/components/layout/Layout.tsx", "utf8");
    expect(
      layout.match(/lg:pl-\[var\(--rail-w\)\] lg:transition-\[padding-left\]/g)
        ?.length,
    ).toBe(2);
  });
});

describe("premium surface treatment", () => {
  // The rail is the frame around every desktop page, so its finish is pinned
  // here: a glass pane with a hairline edge, gradient active states, a utility
  // dock and explicit keyboard focus. A refactor that strips these should fail
  // rather than quietly ship the flat strip it replaced.
  const source = readFileSync("src/components/layout/AppRail.tsx", "utf8");

  it("paints the rail as a layered glass surface, not a flat card", () => {
    expect(source).toContain("backdrop-blur-xl");
    expect(source).toContain(
      "bg-gradient-to-b from-card via-card/98 to-card/95",
    );
    expect(source).toContain("dark:from-background dark:via-background/98");
  });

  it("gives the current workspace a gradient pill with an inset hairline", () => {
    expect(source).toContain("from-primary/20 via-primary/10 to-primary/5");
    expect(source).toContain(
      "shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.20)]",
    );
    // The accent bar carries a glow rather than a flat 2px line.
    expect(source).toContain("shadow-[0_0_10px_hsl(var(--primary)/0.65)]");
  });

  it("separates the utility controls into an inset dock", () => {
    expect(source).toContain("Utility dock");
    expect(source).toContain(
      "rounded-2xl border border-border/50 bg-gradient-to-b from-muted/40",
    );
  });

  it("rings every rail control on keyboard focus and presses on click", () => {
    expect(source).toContain(
      "focus-visible:ring-2 focus-visible:ring-primary/45",
    );
    expect(source).toContain("active:scale-[0.94]");
    // Motion is opt-out for anyone who asked for reduced motion.
    expect(source).toContain("motion-reduce:transition-none");
  });

  it("trails each section label with a hairline rule", () => {
    expect(source).toContain(
      "h-px flex-1 bg-gradient-to-r from-border/70 to-transparent",
    );
  });
});

describe("menu opening behaviour", () => {
  beforeEach(() => {
    // The suites above leave a collapse preference behind; this one is about
    // what a first visit shows.
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-rail");
  });

  // The two complaints this fixes, pinned so they cannot come back: a first
  // layer of unlabelled symbols, and a workspace that lists every tool as one
  // flat wall instead of foldable categories.
  it("shows labelled destinations on arrival, never symbols alone", () => {
    renderRail("/paint-calculator");
    const aside = document.querySelector("aside");
    expect(aside?.getAttribute("data-collapsed")).toBe("false");
    expect(
      screen.getByRole("navigation", { name: "Construction Tools" }),
    ).toBeInTheDocument();
    // A tool name is readable without hovering for a tooltip.
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
  });

  it("groups the workspace into foldable categories with counts", async () => {
    renderRail("/paint-calculator");
    const column = screen.getByRole("navigation", {
      name: "Construction Tools",
    });
    const headings = within(column)
      .getAllByRole("button")
      .filter((element) => element.hasAttribute("aria-controls"));
    expect(headings.length).toBeGreaterThan(1);
    for (const heading of headings) {
      expect(heading.getAttribute("aria-expanded")).toMatch(/true|false/);
      // Each heading owns the panel it controls.
      const panelId = heading.getAttribute("aria-controls");
      expect(document.getElementById(panelId!)).toBeTruthy();
    }
  });

  it("links Plan Studio and the plan photo reader from the Plans & Studio workspace", () => {
    openColumn("/plan-studio");
    const studio = screen
      .getAllByRole("link", { name: /Plan Studio/ })
      .find((element) => element.getAttribute("href") === "/plan-studio");
    expect(studio).toBeTruthy();
    expect(
      screen
        .getAllByRole("link")
        .some((element) => element.getAttribute("href") === "/floor-plan-ocr"),
    ).toBe(true);
  });

  it("names rail controls with the words they show (WCAG 2.5.3)", () => {
    const { container } = renderRail();
    expect(labelInNameViolations(container)).toEqual([]);
    const market = screen
      .getAllByRole("button", { name: /Market and currency preferences/ })
      .find((b) => b.textContent?.trim());
    if (market) {
      expect(market.getAttribute("aria-label") ?? "").toMatch(
        /^[A-Z]{2} · \S+ [A-Z]{3}, /,
      );
    }
  });
});
