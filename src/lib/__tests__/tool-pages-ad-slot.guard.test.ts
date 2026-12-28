/**
 * Every catalogued calculator page carries an in-page ad slot (batch ADS-6).
 *
 * The layout adds no ad on tool routes (`shouldShowLayoutAd`), on the
 * understanding that each tool page places its own. 15 pages did not, so
 * they showed no ad at all. This reads the real route table and follows
 * each route's page through its imports (shells such as
 * SpecialtyCalculatorShell / SpecialistToolPage count) to an `<AdSlot`.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { TOOL_ROUTES } from "@/config/tool-index";
import { shouldShowLayoutAd } from "@/lib/ad-placement-policy";

const ROOT = process.cwd();
const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const WRAPPERS = new Set([
  "Suspense",
  "RequireSession",
  "RequireAuth",
  "RequireAdmin",
  "ErrorBoundary",
  "PageLoader",
  "RoutePage",
  "Navigate",
  "Layout",
]);

function resolve(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = normalize(join(dirname(from), spec));
  else return null;
  for (const ext of ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    if (existsSync(join(ROOT, base + ext)) && !(base + ext).endsWith("/"))
      if (/\.(tsx|ts)$/.test(base + ext)) return base + ext;
  }
  return null;
}

function rendersAdSlot(
  file: string,
  depth = 0,
  seen = new Set<string>(),
): boolean {
  if (seen.has(file) || depth > 4) return false;
  seen.add(file);
  const src = read(file);
  if (/<AdSlot\b/.test(src)) return true;
  for (const m of src.matchAll(/from "([^"]+)"/g)) {
    const r = resolve(m[1], file);
    if (r && r.endsWith(".tsx") && /src\/(components|pages)\//.test(r)) {
      if (rendersAdSlot(r, depth + 1, seen)) return true;
    }
  }
  return false;
}

const app = read("src/App.tsx");
const imports = new Map<string, string>();
for (const m of app.matchAll(
  /const (\w+)\s*=\s*(?:lazy|lazyWithRetry)\(\s*(?:\(\)\s*=>\s*)?import\(\s*"([^"]+)"/g,
))
  imports.set(m[1], m[2]);
for (const m of app.matchAll(/import (\w+) from "([^"]+)"/g))
  if (!imports.has(m[1])) imports.set(m[1], m[2]);

const routePage = new Map<string, string>();
for (const chunk of app.split(/<Route\b/).slice(1)) {
  const body = chunk.split("</Route>")[0];
  const path = body.match(/path="([^"]+)"/)?.[1];
  const el = body.match(/element=\{([\s\S]*)/)?.[1];
  if (!path || !el) continue;
  const tag = [...el.matchAll(/<(\w+)/g)]
    .map((m) => m[1])
    .find((t) => !WRAPPERS.has(t));
  const spec = tag && imports.get(tag);
  const file = spec && resolve(spec, "src/App.tsx");
  const key = `/${path.replace(/^\/+/, "").replace(/\/+$/, "")}`;
  if (file && !file.includes("/admin/") && !routePage.has(key))
    routePage.set(key, file);
}

describe("calculator pages and ad slots", () => {
  const tools = [...TOOL_ROUTES].filter((p) => p !== "/");

  it("every catalogued tool route is in the route table", () => {
    const missing = tools.filter((p) => !routePage.has(p));
    expect(missing).toEqual([]);
  });

  it("the layout leaves tool routes to the page", () => {
    for (const p of tools) expect(shouldShowLayoutAd(p)).toBe(false);
  });

  it("every tool page renders its own AdSlot", () => {
    const without = tools
      .filter((p) => routePage.has(p))
      .filter((p) => !rendersAdSlot(routePage.get(p)!))
      .map((p) => `${p} -> ${routePage.get(p)}`);
    expect(without).toEqual([]);
  });
});
