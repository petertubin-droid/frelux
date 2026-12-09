/**
 * Calculators earn no Search Console clicks while Learn articles do (export of
 * 2026-12-04). These pin the three served-HTML fixes for that:
 *  - every calculator guide reaches the static HTML of the route it renders on;
 *  - every Learn article links to the calculator that does its arithmetic;
 *  - tool titles say what the tool is and fit in a result.
 */
import { readdirSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import {
  GUIDE_ROUTES,
  GUIDE_SUPPORT_FILES,
  REGISTRY_GUIDE_ROUTES,
  TAB_ONLY_GUIDES,
  guideToHtml,
} from "../../../scripts/generate-calculator-guide-prerender";
import {
  calculatorGuideFaqs,
  calculatorGuideHtml,
} from "../../../scripts/generated/calculator-guides.mjs";
import {
  ARTICLE_TOOL_RULES,
  toolPathsForArticle,
} from "../../../scripts/lib/article-tool-match.mjs";
import {
  toolAnchorText,
  toolSeoTitle,
} from "../../../scripts/lib/tool-seo.mjs";
import { plasterRenderCalculatorGuide } from "@/content/calculator-guides/plaster-render-calculator";

const registryPaths = new Set(
  CONSTRUCTION_TOOLS.map((t) =>
    String(t.to || `/${t.slug}`).replace(/(.)\/+$/, "$1"),
  ),
);

describe("calculator guides in the served HTML", () => {
  const guideFiles = readdirSync(
    join(process.cwd(), "src/content/calculator-guides"),
  ).filter(
    (f) =>
      f.endsWith(".ts") &&
      !f.endsWith(".test.ts") &&
      !GUIDE_SUPPORT_FILES.has(f),
  );

  it("maps every guide except the tab-only ones to a route", () => {
    const mapped =
      Object.keys(GUIDE_ROUTES).length +
      TAB_ONLY_GUIDES.size +
      Object.keys(REGISTRY_GUIDE_ROUTES).length;
    expect(mapped).toBe(guideFiles.length);
  });

  it("generated HTML exists for every mapped route (rerun npm run guides:prerender)", () => {
    expect(Object.keys(calculatorGuideHtml).sort()).toEqual(
      [
        ...Object.values(GUIDE_ROUTES),
        ...Object.values(REGISTRY_GUIDE_ROUTES).flat(),
      ].sort(),
    );
    for (const [route, faqs] of Object.entries(calculatorGuideFaqs)) {
      expect(faqs.length, route).toBeGreaterThan(0);
    }
  });

  it("each guide is a substantial, distinct body of text", () => {
    const seen = new Set<string>();
    const bodies = new Set<string>();
    for (const [route, html] of Object.entries(calculatorGuideHtml)) {
      // One registry guide served on alias routes (roof covering estimator and
      // calculator) is the same guide, not a repeated one.
      if (bodies.has(String(html))) continue;
      bodies.add(String(html));
      const words = String(html)
        .replace(/<[^>]+>/g, " ")
        .split(/\s+/)
        .filter(Boolean);
      expect(words.length, route).toBeGreaterThan(500);
      const opening = words.slice(0, 40).join(" ");
      expect(seen.has(opening), route).toBe(false);
      seen.add(opening);
    }
  });

  it("renders the same headings and figures as the React block", () => {
    const html = guideToHtml(plasterRenderCalculatorGuide);
    expect(html).toContain(
      `<h2 id="${plasterRenderCalculatorGuide.slug}-guide">`,
    );
    expect(html).toContain("<h3>Worked example</h3>");
    expect(html).toContain("<table>");
    expect(html).toContain(
      plasterRenderCalculatorGuide.faqs[0].question.replace(/&/g, "&amp;"),
    );
  });

  it("escapes markup in guide text", () => {
    const html = guideToHtml({
      ...plasterRenderCalculatorGuide,
      heading: `<script>alert("x")</script>`,
    });
    expect(html).not.toContain("<script>");
  });
});

describe("Learn articles link to their calculators", () => {
  it("every rule points at a real calculator route", () => {
    for (const rule of ARTICLE_TOOL_RULES) {
      for (const path of rule.paths) {
        expect(registryPaths.has(path), `${rule.test} → ${path}`).toBe(true);
      }
    }
  });

  it.each([
    ["complete-guide-pop-ceiling-installation", "/pop-ceiling-calculator"],
    ["eifs-etics-external-wall-insulation-systems", "/eifs-wall-estimator"],
    ["ca-icf-overview", "/icf-wall-estimator"],
    [
      "commercial-screeding-systems-and-underfloor-heating",
      "/screeding-calculator",
    ],
    ["tile-layout-patterns-herringbone-straight-diagonal", "/tile-calculator"],
    [
      "acoustic-and-fire-rated-drywall-partition-assemblies",
      "/drywall-calculator",
    ],
    ["how-to-take-off-a-timber-roof", "/roof-framing-calculator"],
    ["cost-of-building-3-bedroom-bungalow", "/build-to-roof-estimator"],
  ])("%s leads with %s", (slug, path) => {
    expect(toolPathsForArticle({ slug })[0]).toBe(path);
  });

  it("falls back to whole-project tools and caps the list", () => {
    expect(toolPathsForArticle({ slug: "about-our-editorial-team" })).toEqual([
      "/build-to-roof-estimator",
      "/boq-generator",
    ]);
    expect(
      toolPathsForArticle({ slug: "plaster-render-paint-tile-screed" }).length,
    ).toBeLessThanOrEqual(3);
  });
});

describe("tool titles in search results", () => {
  const KIND =
    /calculat|estimat|takeoff|generator|index|check|planner|diagnosis|tracker|converter|comparison|assistant|counter|preview|timeline|sequence|designer|worksheet|editor|analysis|reference|advisor|certificate|score|sync|refresh|assessment|prices|import|credit|comfort|recovery/i;

  it("anchor text names the kind of tool", () => {
    for (const tool of CONSTRUCTION_TOOLS) {
      expect(toolAnchorText(tool), tool.slug).toMatch(KIND);
    }
  });

  it("authored titles fit in a result without truncation", () => {
    for (const tool of CONSTRUCTION_TOOLS) {
      expect(toolSeoTitle(tool).length, tool.slug).toBeLessThanOrEqual(65);
    }
  });

  it.each([
    "/reinforcement",
    "/septic-sizing-calculator",
    "/temporary-works-calculator",
  ])("%s has an authored, query-shaped title", (path) => {
    const tool = CONSTRUCTION_TOOLS.find(
      (t) => String(t.to).replace(/\/$/, "") === path,
    )!;
    expect(tool.seoTitle).toMatch(/Calculator/);
    expect(tool.seoDescription?.length).toBeGreaterThan(80);
  });
});
