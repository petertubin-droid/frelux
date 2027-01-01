/**
 * A template that ships with the site (sitemap, prerendered HTML, bundled
 * FALLBACK_TEMPLATES) but has no database row still opens. Live audit: the
 * sitemap lists /templates/hall-cornice-pop-ceiling/ and
 * /templates/icf-200mm-basement-wall-north-america/, the database has no row
 * for either, and both pages dropped to "Template Not Found" titled "Template".
 */
import { describe, expect, it, vi } from "vitest";

const single = vi.fn();
vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => {
    const chain: Record<string, unknown> = {};
    for (const m of ["from", "select", "eq"]) chain[m] = () => chain;
    chain.single = () => single();
    return chain;
  },
}));

import { getPublicTemplateBySlug } from "@/lib/templates";

describe("getPublicTemplateBySlug", () => {
  it.each(["hall-cornice-pop-ceiling", "icf-200mm-basement-wall-north-america"])(
    "opens the bundled %s when the database has no row",
    async (slug) => {
      single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116", message: "0 rows" } });
      const t = await getPublicTemplateBySlug(slug);
      expect(t?.slug).toBe(slug);
      expect(t?.name).toBeTruthy();
    },
  );

  it("prefers the database row when there is one", async () => {
    single.mockResolvedValueOnce({ data: { slug: "balcony-screed", name: "Balcony Screed (DB)" }, error: null });
    expect((await getPublicTemplateBySlug("balcony-screed"))?.name).toBe("Balcony Screed (DB)");
  });

  it("still reports not found for a slug nobody ships", async () => {
    single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116", message: "0 rows" } });
    expect(await getPublicTemplateBySlug("no-such-template")).toBeNull();
  });

  it("does not hide a real database failure behind bundled data", async () => {
    single.mockResolvedValueOnce({ data: null, error: { code: "500", message: "boom" } });
    await expect(getPublicTemplateBySlug("hall-cornice-pop-ceiling")).rejects.toBeTruthy();
  });
});
