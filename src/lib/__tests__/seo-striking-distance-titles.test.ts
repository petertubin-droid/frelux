import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Batch 2 of the search visibility work: guides that Search Console shows on
// positions 6 to 36 get titles carrying the words people actually type. The
// migration is the only place these values live, so the test reads it the way
// the database receives it.
const sql = readFileSync(
  join(__dirname, "../../../supabase/migrations/20261231190000_seo_striking_distance_titles.sql"),
  "utf8",
);
const rows = [
  ...sql.matchAll(
    /SET meta_title = '((?:[^']|'')*)', meta_description = '((?:[^']|'')*)' WHERE slug = '([^']+)' AND status = 'published'/g,
  ),
].map(([, title, description, slug]) => ({
  slug,
  title: title.replace(/''/g, "'"),
  description: description.replace(/''/g, "'"),
}));
const bySlug = Object.fromEntries(rows.map((r) => [r.slug, r]));

// slug -> the Search Console query the title must answer, word for word.
const TARGET_QUERY: Record<string, RegExp> = {
  "cement-sand-ratio-screeding-explained": /sand/i,
  "complete-guide-wall-screeding-professional": /how to screed a wall/i,
  "what-is-mineral-stone-paint": /^mineral stone paint/i,
  "stucco-textures-and-finish-options": /stucco paint finish/i,
  "how-paint-colors-affect-mood-and-space-perception": /wall colors affect how a room feels/i,
  "how-to-calculate-screeding-material-quantities": /calculate wall screeding materials/i,
  "types-of-pop-ceiling-designs-and-patterns": /types of pop ceiling/i,
  "de-masonry-gypsum-overview": /german plaster/i,
  "ca-icf-overview": /icf blocks in canada/i,
};

describe("striking-distance title migration", () => {
  it("updates exactly the nine researched guides, once each", () => {
    expect(rows.map((r) => r.slug).sort()).toEqual(Object.keys(TARGET_QUERY).sort());
  });

  it.each(Object.entries(TARGET_QUERY))("%s: the title answers its search", (slug, query) => {
    expect(bySlug[slug].title).toMatch(query);
  });

  it("every title and description fits a search result without being cut", () => {
    for (const r of rows) {
      expect(r.title.length, r.slug).toBeLessThanOrEqual(60);
      expect(r.description.length, r.slug).toBeLessThanOrEqual(160);
      expect(r.description.length, r.slug).toBeGreaterThanOrEqual(100);
    }
  });

  it("drops the templated wall-finishing description that every country guide repeated", () => {
    for (const r of rows) {
      expect(r.description).not.toMatch(/why it is built that way and where it fails/);
    }
  });

  it("only touches published articles and never their body", () => {
    expect(sql).not.toMatch(/\bcontent\s*=/i);
    expect(sql).not.toMatch(/\bstatus\s*=\s*'(?!published)/i);
    expect(rows.every((r) => !/[\u2013\u2014]/.test(r.title))).toBe(true);
  });
});
