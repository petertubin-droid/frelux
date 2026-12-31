import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Batch 3: every wall-finishing country overview used to share one templated
// snippet, so Google saw 32 near-identical descriptions. These tests read the
// migration the database receives and pin what a searcher would see.
const sql = readFileSync(
  join(__dirname, "../../../supabase/migrations/20261231193000_seo_unique_wall_finishing_descriptions.sql"),
  "utf8",
);
const rows = [
  ...sql.matchAll(/SET meta_description = '((?:[^']|'')*)' WHERE slug = '([^']+)'([^;]*);/g),
].map(([, d, slug, guard]) => ({ slug, description: d.replace(/''/g, "'"), guard }));

const COUNTRY: Record<string, RegExp> = {
  ca: /Canad/,
  de: /German/,
  gb: /UK|British/,
  jp: /Japan/,
  us: /\bUS\b/,
};

describe("unique wall-finishing descriptions", () => {
  it("covers the 32 templated overviews, each once", () => {
    expect(rows).toHaveLength(32);
    expect(new Set(rows.map((r) => r.slug)).size).toBe(32);
  });

  it("no two guides share a description, and none repeats the template", () => {
    expect(new Set(rows.map((r) => r.description)).size).toBe(rows.length);
    for (const r of rows) expect(r.description).not.toMatch(/why it is built that way/);
  });

  it("each description names the guide's own country", () => {
    for (const r of rows) {
      const cc = r.slug.slice(0, 2);
      expect(r.description, r.slug).toMatch(COUNTRY[cc]);
    }
  });

  it("each reads as a whole sentence inside a search result", () => {
    for (const r of rows) {
      expect(r.description.length, r.slug).toBeGreaterThanOrEqual(110);
      expect(r.description.length, r.slug).toBeLessThanOrEqual(158);
      expect(r.description, r.slug).toMatch(/\.$/);
      expect(r.description, r.slug).not.toMatch(/\b(and|the|why|where|of)\.$/);
    }
  });

  it("only replaces the template, never a description someone edited by hand", () => {
    for (const r of rows) {
      expect(r.guard).toContain("status = 'published'");
      expect(r.guard).toContain("ILIKE '%why it is built that way and where it fails%'");
    }
  });
});
