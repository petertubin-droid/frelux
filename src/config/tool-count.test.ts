/**
 * One count, one source.
 *
 * The audit of 11 Dec 2026 found the public metrics page advertising 45 tools
 * while the registry held 110, and a homepage band that already read the
 * registry. These tests hold the rule: a published count is derived from
 * `CONSTRUCTION_TOOLS`, and anything a tool page claims about gating must name
 * a route the registry actually ships.
 */

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { TOOLS_SHIPPED, calibratedCalculatorLabel } from "@/config/tool-count";
import { PREMIUM_ENGINES } from "@/config/premium-engines";

describe("published tool counts come from the registry", () => {
  it("reports the registry length, not a typed figure", () => {
    expect(TOOLS_SHIPPED).toBe(CONSTRUCTION_TOOLS.length);
  });

  it("never claims more tools than the registry holds", () => {
    const label = calibratedCalculatorLabel();
    const claimed = Number(label.replace(/[^0-9]/g, ""));
    expect(claimed).toBeLessThanOrEqual(CONSTRUCTION_TOOLS.length);
    expect(claimed).toBeGreaterThan(0);
  });

  it("leaves no tool count typed by hand in a page", () => {
    // A page may render a count; it may not own one.
    const metrics = readFileSync(
      join(process.cwd(), "src/pages/Metrics.tsx"),
      "utf8",
    );
    expect(metrics).not.toMatch(/const TOOLS_SHIPPED\s*=\s*\d+/);
    expect(metrics).toContain('from "@/config/tool-count"');
  });
});

describe("every gated engine is a tool the registry ships", () => {
  it("matches a registry route, so a rename cannot silently ungate a tool", () => {
    const routes = new Set(CONSTRUCTION_TOOLS.map((tool) => tool.to));
    const missing = PREMIUM_ENGINES.map((engine) => engine.route).filter(
      (route) => !routes.has(route),
    );
    expect(missing).toEqual([]);
  });
});
