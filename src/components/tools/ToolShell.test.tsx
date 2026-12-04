/**
 * The shell's contract: a catalogued page presents its own catalogue entry and
 * its own question set, and never another tool's.
 */
import { readFileSync, readdirSync } from "fs";
import { beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import ToolShell from "@/components/tools/ToolShell";
import { relatedToolsFor } from "@/lib/tools/related-tools";
import {
  CONSTRUCTION_TOOLS,
  findToolByRoute,
} from "@/config/construction-tools";
import { SITE_URL } from "@/lib/site-config";
import { getToolFaqGroupByRoute } from "@/config/tool-faqs";
import { getMarketToolCopy } from "@/lib/globalization/construction-terminology";

const renderAt = (path: string, ui = <p>calculator body</p>) =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

beforeEach(() => {
  // The SEO hook reads the pathname, and jsdom's default "/" has its own shared
  // listing copy, so pin the URL to the tool route under test.
  window.history.pushState({}, "", "/margin-calculator");
});

describe("tool shell", () => {
  it("reads a market's own noun for the page heading", () => {
    // The catalogue lists this tool as "Reinforcement / Steel", which is the
    // right card title in a tools list and the wrong heading on the page: no
    // visitor searches for that phrase. The market's own term supplies the
    // heading, and a tool whose copy does not vary by market keeps its title.
    const listed = findToolByRoute("/reinforcement")!;
    expect(listed.title).toBe("Reinforcement / Steel");
    expect(getMarketToolCopy(listed.slug, "US", listed).heading).toBe(
      "Rebar Estimator",
    );
    expect(getMarketToolCopy(listed.slug, "NG", listed).heading).toBe(
      "Iron Rods Estimator",
    );

    renderAt(
      "/reinforcement",
      <ToolShell route="/reinforcement">body</ToolShell>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Estimator",
    );
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent(
      "Reinforcement / Steel",
    );

    const steady = findToolByRoute("/concrete-takeoff-calculator")!;
    expect(getMarketToolCopy(steady.slug, "US", steady)).toBe(steady);
  });

  it("renders the catalogue title and description for the address served", () => {
    const tool = findToolByRoute("/concrete-takeoff-calculator");
    expect(tool?.title).toBe("Concrete Slab Takeoff");
    renderAt(
      "/concrete-takeoff-calculator",
      <ToolShell>calculator body</ToolShell>,
    );
    expect(
      screen.getByRole("heading", { name: "Concrete Slab Takeoff" }),
    ).toBeTruthy();
    expect(screen.getAllByText(tool!.does).length).toBeGreaterThan(0);
    expect(screen.getByText("calculator body")).toBeTruthy();
  });

  it("adds one shared accuracy-feedback control to every catalogued tool", () => {
    renderAt(
      "/concrete-takeoff-calculator",
      <ToolShell route="/concrete-takeoff-calculator">body</ToolShell>,
    );
    expect(
      screen.getByRole("heading", { name: "Was this result accurate?" }),
    ).toBeTruthy();
    const heading = screen.getByRole("heading", {
      name: "Was this result accurate?",
    });
    expect(heading.id).toBeTruthy();
    expect(heading.closest("section")).toHaveAttribute(
      "aria-labelledby",
      heading.id,
    );
    expect(
      document.querySelectorAll(`[aria-labelledby="${heading.id}"]`),
    ).toHaveLength(1);
  });

  it("allows result shells to avoid duplicate feedback controls", () => {
    renderAt(
      "/concrete-takeoff-calculator",
      <ToolShell
        route="/concrete-takeoff-calculator"
        showAccuracyFeedback={false}
      >
        body
      </ToolShell>,
    );
    expect(
      screen.queryByRole("heading", { name: "Was this result accurate?" }),
    ).toBeNull();
  });

  it("resolves the tool's own questions and not a neighbour's", () => {
    const own = getToolFaqGroupByRoute("/concrete-takeoff-calculator");
    const blinds = getToolFaqGroupByRoute("/window-blind-calculator");
    expect(own?.slug).toBe("concrete-takeoff-calculator");
    expect(blinds?.slug).toBe("window-blinds");
    // The page this shell replaced rendered the blind set above its own.
    expect(own?.slug).not.toBe(blinds?.slug);
    expect(own!.questions.length).toBeGreaterThan(0);
  });

  it("offers neighbours in the same category first and never the tool itself", () => {
    const tool = findToolByRoute("/concrete-takeoff-calculator")!;
    const links = relatedToolsFor(tool, 3);
    expect(links).toHaveLength(3);
    expect(links.map((l) => l.path)).not.toContain(tool.to);
    const sameCategory = tool.category;
    for (const link of links) {
      const neighbour = findToolByRoute(link.path);
      expect(neighbour?.category).toBe(sameCategory);
    }
  });

  it("serves a locale-prefixed address from the same catalogue entry", () => {
    renderAt("/fr/concrete-takeoff-calculator", <ToolShell>body</ToolShell>);
    expect(
      screen.getByRole("heading", { name: "Concrete Slab Takeoff" }),
    ).toBeTruthy();
  });

  it("renders no tool chrome for an address outside the catalogue", () => {
    renderAt("/not-a-catalogued-tool", <ToolShell>plain body</ToolShell>);
    expect(screen.getByText("plain body")).toBeTruthy();
    expect(screen.queryByText("Construction Tools")).toBeNull();
  });

  it("pins every migrated page to the address App.tsx serves it at", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    const mods = new Map<string, string>();
    for (const m of app.matchAll(
      /const\s+(\w+)\s*=\s*lazy\(\s*\(\)\s*=>\s*import\(\s*"([^"]+)"\s*\)/g,
    )) {
      mods.set(m[1], m[2].replace("@/", "src/"));
    }
    const servedAt = new Map<string, Set<string>>();
    for (const chunk of app.split('path="').slice(1)) {
      const quote = chunk.indexOf('"');
      if (quote === -1) continue;
      const route = chunk.slice(0, quote);
      const head = chunk.slice(0, 1600);
      for (const m of head.matchAll(/<([A-Z]\w+)/g)) {
        const mod = mods.get(m[1]);
        if (!mod) continue;
        if (!servedAt.has(mod)) servedAt.set(mod, new Set());
        servedAt.get(mod)!.add(route);
      }
    }

    const migrated = readdirSync("src/pages")
      .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
      .map((f) => `src/pages/${f}`)
      .filter((file) => readFileSync(file, "utf8").includes("ToolShell"));

    expect(migrated.length).toBeGreaterThan(0);
    for (const file of migrated) {
      const src = readFileSync(file, "utf8");
      const served = servedAt.get(file.replace(/\.tsx$/, ""));
      expect(served, `${file} must be routed in App.tsx`).toBeTruthy();
      const declared = src.match(/<ToolShell[\s\S]{0,400}?route="([^"]+)"/);
      if (declared) {
        const route = declared[1];
        expect(
          findToolByRoute(route),
          `${route} must be catalogued`,
        ).toBeDefined();
        expect([...served!], `${file} served at a different address`).toContain(
          route,
        );
        continue;
      }
      // One page can serve several tools and name its route from the engine, as
      // the shared takeoff page does. Then every address it answers at has to be
      // catalogued, and it has to answer at more than one, or the page would be
      // guessing its own address.
      expect(src, `${file} must state a route`).toMatch(
        /<ToolShell[\s\S]{0,400}?route=\{/,
      );
      expect(
        served!.size,
        `${file} serves a single address, so name it`,
      ).toBeGreaterThan(1);
      for (const route of served!) {
        expect(
          findToolByRoute(route),
          `${route} answers from ${file} but is not catalogued`,
        ).toBeDefined();
      }
    }
  });

  it("puts the catalogue search copy on the document", () => {
    const tool = findToolByRoute("/margin-calculator")!;
    expect(tool.seoTitle).toBe(
      "Profit Margin & Markup Calculator for Contractors | FRELUX",
    );
    renderAt(
      "/margin-calculator",
      <ToolShell route="/margin-calculator">x</ToolShell>,
    );
    expect(document.title).toBe(tool.seoTitle);
    const description = document.head.querySelector('meta[name="description"]');
    expect(description?.getAttribute("content")).toBe(tool.seoDescription);
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute("href")).toContain("/margin-calculator");
  });

  it("ends on the same listing copy the prerendered head carries", async () => {
    const { toolSeoTitle, toolSeoDescription } = await import(
      "../../../scripts/lib/tool-seo.mjs"
    );
    const tool = findToolByRoute("/reinforcement")!;
    window.history.pushState({}, "", "/reinforcement");
    renderAt("/reinforcement", <ToolShell route="/reinforcement">x</ToolShell>);
    await waitFor(() => expect(document.title).toBe(toolSeoTitle(tool)));
    expect(
      document.head
        .querySelector('meta[name="description"]')
        ?.getAttribute("content"),
    ).toBe(toolSeoDescription(tool));
  });

  it("emits one breadcrumb trail that matches the visible crumbs", () => {
    renderAt(
      "/margin-calculator",
      <ToolShell route="/margin-calculator">x</ToolShell>,
    );
    const scripts = document.head.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    const trails = [...scripts]
      .map((el) => {
        try {
          return JSON.parse(el.textContent || "{}");
        } catch {
          return {};
        }
      })
      .filter((data) => data["@type"] === "BreadcrumbList");
    expect(trails).toHaveLength(1);
    const names = trails[0].itemListElement.map(
      (item: { name: string }) => item.name,
    );
    expect(names).toEqual([
      "Home",
      "Construction Tools",
      "Project & Cost",
      "Profit Margin Calculator",
    ]);
    // The page itself is text in the crumbs, not a link back to itself.
    const nav = screen.getByRole("navigation", { hidden: true });
    expect(nav.textContent).toContain("Profit Margin Calculator");
  });

  it("declares the tool as a free web calculator", () => {
    const tool = findToolByRoute("/margin-calculator")!;
    renderAt(
      "/margin-calculator",
      <ToolShell route="/margin-calculator">x</ToolShell>,
    );
    const scripts = [
      ...document.head.querySelectorAll('script[type="application/ld+json"]'),
    ];
    const apps = scripts
      .map((el) => {
        try {
          return JSON.parse(el.textContent || "{}");
        } catch {
          return {};
        }
      })
      .filter((data) => data["@type"] === "WebApplication");
    expect(apps).toHaveLength(1);
    expect(apps[0].url).toBe(`${SITE_URL}${tool.to}`);
    expect(apps[0].name).toBe(`FRELUX ${tool.heading ?? tool.title}`);
    expect(apps[0].offers.price).toBe("0");
    expect(apps[0].offers.priceCurrency).toBeTruthy();
  });

  it("carries the header features a tool adds to its own heading", () => {
    // Three pages kept a photograph, a methodology link or a market selector in
    // their header. The shell must place each one, or the page loses it.
    renderAt(
      "/concrete-takeoff-calculator",
      <ToolShell
        actions={<button type="button">Share</button>}
        image="https://static.wixstatic.com/media/example.jpg"
        methodologyLink
        backTo="/construction-tools"
        backLabel="Construction tools"
      >
        body
      </ToolShell>,
    );
    expect(screen.getByRole("button", { name: "Share" })).toBeTruthy();
    // The photograph is painted behind the heading rather than placed as an
    // image element, so the address appears in the markup either way.
    expect(document.body.innerHTML).toContain("example.jpg");
    expect(
      screen.getByText("Construction tools").closest("a")?.getAttribute("href"),
    ).toBe("/construction-tools");
  });

  it("covers every catalogued route with an entry lookup that round trips", () => {
    for (const tool of CONSTRUCTION_TOOLS) {
      expect(findToolByRoute(tool.to)?.slug, tool.to).toBe(tool.slug);
      expect(findToolByRoute(`${tool.to}/`)?.slug, tool.to).toBe(tool.slug);
    }
  });
});
