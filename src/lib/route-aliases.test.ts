import { describe, expect, it } from "vitest";
import {
  clampDescription,
  loadRouteAliases,
  normalizePath,
  parseNetlifyAliases,
  parseRouterAliases,
  resolveAliases,
} from "../../scripts/lib/route-aliases.mjs";

describe("route aliases", () => {
  it("normalizes paths", () => {
    expect(normalizePath("/a/b/")).toBe("/a/b");
    expect(normalizePath("https://freluxtools.com/x/?q=1")).toBe("/x");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("nope")).toBeNull();
  });

  it("parses single-line and multi-line Navigate routes, skipping params", () => {
    const src = `
      <Route path="/tools/finishes/paint" element={<Navigate to="/paint-calculator" replace />} />
      <Route
        path="/icf-calculator"
        element={
          <Navigate to="/icf-wall-estimator" replace />
        }
      />
      <Route path="/p/:id" element={<Navigate to="/projects" replace />} />
      <Route path="/real" element={<RealPage />} />`;
    const m = parseRouterAliases(src);
    expect(m.get("/tools/finishes/paint")).toBe("/paint-calculator");
    expect(m.get("/icf-calculator")).toBe("/icf-wall-estimator");
    expect(m.has("/p/:id")).toBe(false);
    expect(m.has("/real")).toBe(false);
  });

  it("parses same-site 301 rules and ignores rewrites, wildcards and other hosts", () => {
    const toml = `
[[redirects]]
  from = "/calculators/"
  to = "/construction-tools/"
  status = 301
  force = true
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
[[redirects]]
  from = "/old"
  to = "https://example.com/new"
  status = 301
[[redirects]]
  from = "/blog/*"
  to = "/articles/:splat"
  status = 301`;
    const m = parseNetlifyAliases(toml);
    expect([...m.entries()]).toEqual([["/calculators", "/construction-tools"]]);
  });

  it("resolves chains and refuses loops", () => {
    const r = resolveAliases(new Map([["/a", "/b"], ["/b", "/c"], ["/x", "/y"], ["/y", "/x"]]));
    expect(r.get("/a")).toBe("/c");
    expect(r.get("/x")).toBeNull();
  });

  it("finds the real repository aliases, with the edge rule present for the wall estimators", () => {
    const r = loadRouteAliases();
    expect(r.get("/tools/finishes/paint")).toBe("/paint-calculator");
    expect(r.get("/eifs-calculator")).toBe("/eifs-wall-estimator");
    expect(r.get("/icf-calculator")).toBe("/icf-wall-estimator");
  });

  it("clamps descriptions on sentence, then word boundaries", () => {
    const short = "Fits already.";
    expect(clampDescription(short)).toBe(short);
    const two = `${"Estimate cement, sand and blocks for a wall with openings deducted and waste allowed for every course laid".slice(0, 120)}. Second sentence that pushes it well past the limit of the display.`;
    const out = clampDescription(two, 160);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith(".")).toBe(true);
    const long = "word ".repeat(60);
    const cut = clampDescription(long, 160);
    expect(cut.length).toBeLessThanOrEqual(160);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut).not.toMatch(/wor…$/);
  });
});
