import "./index.ts";
import { getHandler, installDeno, resetCapture } from "../_shared/testing/harness.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handler = getHandler();

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  resetCapture();
  installDeno({
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    SITE_URL: "https://freluxtools.com",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sitemap edge function", () => {
  it("emits valid XML with canonical trailing slashes and escapes translations", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string | URL) => {
      const s = String(url);
      if (s.includes("/rest/v1/paint_colors")) {
        return Promise.resolve(jsonRes([{ slug: "warm-white", updated_at: "2026-01-15T10:00:00Z" }]));
      }
      if (s.includes("/rest/v1/learn_articles")) {
        return Promise.resolve(jsonRes([{ slug: "paint-guide", published_at: "2026-02-01T00:00:00Z", updated_at: "2026-02-02T00:00:00Z" }]));
      }
      if (s.includes("/rest/v1/content_translations")) {
        return Promise.resolve(
          jsonRes([{ locale: "fr&x", content_key: "paint<guide>" }]),
        );
      }
      return Promise.resolve(jsonRes([]));
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/xml");

    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/warm-white/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/learn/paint-guide/</loc>");
    expect(xml).toContain("<lastmod>2026-01-15</lastmod>");
    // Regression: translation locale/content_key must be XML-escaped.
    expect(xml).toContain("fr&amp;x/learn/paint&lt;guide&gt;/");
    expect(xml).not.toContain("paint<guide>");
  });

  it("intersects pro coverage per profile_id and selects category/location ids (no cartesian leak)", async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const s = String(url);
        requestedUrls.push(s);
        if (s.includes("/rest/v1/pro_categories")) {
          return Promise.resolve(
            jsonRes([
              { id: "cat-plumbing", slug: "plumbing", name: "Plumbing", seo_indexable: true },
              { id: "cat-electrical", slug: "electrical", name: "Electrical", seo_indexable: true },
              { id: "cat-hidden", slug: "hidden", name: "Hidden", seo_indexable: false },
            ]),
          );
        }
        if (s.includes("/rest/v1/pro_locations")) {
          return Promise.resolve(
            jsonRes([
              { id: "loc-lagos", slug: "lagos", state: "Lagos", city: "Lagos", seo_indexable: true },
              { id: "loc-abuja", slug: "abuja", state: "FCT", city: "Abuja", seo_indexable: true },
              { id: "loc-hidden", slug: "hidden-city", state: "X", city: "Y", seo_indexable: false },
            ]),
          );
        }
        if (s.includes("/rest/v1/pro_profile_services")) {
          return Promise.resolve(
            jsonRes([
              { profile_id: "alice", service_id: "cat-plumbing" },
              { profile_id: "bob", service_id: "cat-electrical" },
            ]),
          );
        }
        if (s.includes("/rest/v1/pro_profile_locations")) {
          return Promise.resolve(
            jsonRes([
              { profile_id: "alice", location_id: "loc-lagos" },
              { profile_id: "bob", location_id: "loc-abuja" },
            ]),
          );
        }
        return Promise.resolve(jsonRes([]));
      }),
    );

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();

    // Regression: pro_categories & pro_locations must request `id`.
    expect(requestedUrls.find((u) => u.includes("pro_categories"))).toContain("select=id,");
    expect(requestedUrls.find((u) => u.includes("pro_locations"))).toContain("select=id,");

    // True per-profile pairs are emitted.
    expect(xml).toContain("<loc>https://freluxtools.com/pro/plumbing/lagos/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/pro/electrical/abuja/</loc>");
    // False cartesian pairs MUST NOT be emitted.
    expect(xml).not.toContain("/pro/plumbing/abuja/");
    expect(xml).not.toContain("/pro/electrical/lagos/");
    // Non-indexable rows are excluded.
    expect(xml).not.toContain("/pro/hidden/");
    expect(xml).not.toContain("/hidden-city/");
  });

  it("degrades gracefully when upstream fetches fail or timestamps are null/invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const s = String(url);
        if (s.includes("/rest/v1/paint_colors")) {
          return Promise.resolve(
            jsonRes([
              { slug: "null-date", updated_at: null },
              { slug: "bad-date", updated_at: "not-a-date" },
            ]),
          );
        }
        if (s.includes("/rest/v1/color_combinations")) {
          return Promise.resolve(jsonRes({ message: "db error" }, 500));
        }
        if (s.includes("/rest/v1/learn_articles")) {
          return Promise.resolve(jsonRes({ error: "unexpected object" }, 200));
        }
        return Promise.resolve(jsonRes([]));
      }),
    );

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/null-date/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/bad-date/</loc>");
    expect(xml).not.toContain("Invalid Date");
    expect(xml).not.toContain("<lastmod>null</lastmod>");
  });
});
