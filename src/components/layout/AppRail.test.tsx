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

/** Open the labelled column, which a first visit deliberately leaves closed. */
const openColumn = (path = "/") => {
  const view = renderRail(path);
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  return view;
};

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

  it("arrives as a quiet icon rail and opens with the book control", async () => {
    renderRail();
    // First paint is the icon rail: the section list is not thrown at you.
    expect(document.documentElement.dataset.rail).toBe("collapsed");
    expect(
      screen.queryByRole("navigation", { name: "Home" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));

    await waitFor(() => {
      expect(document.documentElement.dataset.rail).toBe("expanded");
    });
    expect(
      screen.getByRole("navigation", { name: "Home" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("frelux.rail.collapsed")).toBe("0");

    // The same control sends it back in.
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() => {
      expect(document.documentElement.dataset.rail).toBe("collapsed");
    });
    expect(window.localStorage.getItem("frelux.rail.collapsed")).toBe("1");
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
    for (const tool of tools) {
      expect(screen.getAllByText(tool.label).length).toBeGreaterThanOrEqual(1);
    }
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
    expect(document.documentElement.dataset.rail).toBe("collapsed");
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
    // visit is the icon rail: the section list is opened, never pushed at you.
    expect(rail?.getAttribute("data-collapsed")).toBe("true");
  });

  it("exposes the rail brand as the site home link", () => {
    // Desktop hides the header brand, so this link is the only way home that
    // a desktop visitor or screen reader gets.
    renderRail();
    const brand = screen.getByRole("link", { name: "FRELUX home" });
    expect(brand).toHaveAttribute("href", "/");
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

  it("opens the column from the current workspace icon instead of reloading the page", async () => {
    renderRail("/paint-calculator");
    expect(
      screen.queryByRole("navigation", { name: "Construction Tools" }),
    ).toBeNull();

    // The icon you are already on is the shortest way to the section list.
    fireEvent.click(screen.getByLabelText("Construction Tools"));
    await waitFor(() =>
      expect(
        screen.getByRole("navigation", { name: "Construction Tools" }),
      ).toBeInTheDocument(),
    );
  });

  it("names each icon on hover while the labels are hidden", () => {
    renderRail();
    // The tip is inside the link, so a collapsed rail is never anonymous.
    expect(screen.getByLabelText("Home").textContent).toContain("Home");
    expect(screen.getByLabelText("Construction Tools").textContent).toContain(
      "Construction Tools",
    );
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
    expect(source).toContain("bg-gradient-to-b from-card via-card/98 to-card/95");
    expect(source).toContain("dark:from-background dark:via-background/98");
  });

  it("gives the current workspace a gradient pill with an inset hairline", () => {
    expect(source).toContain("from-primary/20 via-primary/10 to-primary/5");
    expect(source).toContain("shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.20)]");
    // The accent bar carries a glow rather than a flat 2px line.
    expect(source).toContain("shadow-[0_0_10px_hsl(var(--primary)/0.65)]");
  });

  it("separates the utility controls into an inset dock", () => {
    expect(source).toContain("Utility dock");
    expect(source).toContain("rounded-2xl border border-border/50 bg-gradient-to-b from-muted/40");
  });

  it("rings every rail control on keyboard focus and presses on click", () => {
    expect(source).toContain("focus-visible:ring-2 focus-visible:ring-primary/45");
    expect(source).toContain("active:scale-[0.94]");
    // Motion is opt-out for anyone who asked for reduced motion.
    expect(source).toContain("motion-reduce:transition-none");
  });

  it("trails each section label with a hairline rule", () => {
    expect(source).toContain("h-px flex-1 bg-gradient-to-r from-border/70 to-transparent");
  });
});
