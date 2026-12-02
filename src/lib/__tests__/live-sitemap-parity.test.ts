/**
 * The sitemap a crawler actually fetches is served by the Netlify function,
 * which shadows the generated static file. That function kept its own
 * hand-maintained path list, and the list drifted: tools that were live in the
 * app were missing from the live sitemap.
 *
 * These assertions pin the fix rather than the symptom: the function must read
 * the catalogue-derived list, and that list must carry every catalogued tool.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("live sitemap parity", () => {
  it("reads the generated tool list instead of a hand-kept subset", () => {
    const fn = read("netlify/functions/sitemap.js");
    expect(fn).toContain('from "./tool-paths.mjs"');
    expect(fn).toContain("for (const path of TOOL_PATHS)");
  });

  it("lists every catalogued tool in the generated list", () => {
    const generated = read("netlify/functions/tool-paths.mjs");
    const paths: string[] = JSON.parse(generated.match(/\[[\s\S]*\]/)![0]);
    const missing = CONSTRUCTION_TOOLS.map(
      (tool) => `${tool.to ?? `/${tool.slug}`}/`,
    ).filter((path) => !paths.includes(path));
    expect(missing).toEqual([]);
    expect(paths.length).toBe(CONSTRUCTION_TOOLS.length);
  });
});
