import { getHandler, installDeno, req, resetCapture } from "../_shared/testing/harness.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function loadHandler(env: Record<string, string>) {
  vi.resetModules();
  resetCapture();
  installDeno({
    GSC_PROPERTY: "https://freluxtools.com/",
    ...env,
  });
  await import("./index.ts");
  return getHandler();
}

beforeEach(() => {
  resetCapture();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("seo-search-console edge function", () => {
  it("reports not connected without inventing metrics when credentials are absent", async () => {
    const handler = await loadHandler({});
    const res = await handler(req("POST", "", { action: "status" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.connected).toBe(false);
    expect(data.reason).toBe("no_credential");
  });

  it("rejects unknown action with 400 instead of silently running a query", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const handler = await loadHandler({
      GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "test-token",
    });

    const res = await handler(req("POST", "", { action: "delete_everything" }));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.connected).toBe(false);
    expect(data.error).toMatch(/invalid action/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns connected permission status when property exists in account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          jsonRes({
            siteEntry: [
              { siteUrl: "https://freluxtools.com/", permissionLevel: "siteOwner" },
            ],
          }),
        ),
      ),
    );
    const handler = await loadHandler({
      GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "test-token",
    });

    const res = await handler(req("POST", "", { action: "status" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.connected).toBe(true);
    expect(data.permission).toBe("siteOwner");
  });

  it("reports property_not_in_account when token cannot see the configured property", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          jsonRes({
            siteEntry: [{ siteUrl: "https://other.example/", permissionLevel: "siteOwner" }],
          }),
        ),
      ),
    );
    const handler = await loadHandler({
      GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "test-token",
    });

    const res = await handler(req("POST", "", { action: "status" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.connected).toBe(false);
    expect(data.reason).toBe("property_not_in_account");
  });

  it("returns sitemaps for action=sitemaps", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          jsonRes({ sitemap: [{ path: "https://freluxtools.com/sitemap.xml" }] }),
        ),
      ),
    );
    const handler = await loadHandler({
      GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "test-token",
    });

    const res = await handler(req("POST", "", { action: "sitemaps" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.connected).toBe(true);
    expect(data.sitemaps.sitemap[0].path).toBe("https://freluxtools.com/sitemap.xml");
  });

  it("clamps rowLimit to [1, 250] and computes weighted position totals", async () => {
    const sentLimits: number[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string | URL, init?: RequestInit) => {
        if (init?.body) {
          sentLimits.push(JSON.parse(String(init.body)).rowLimit);
        }
        return Promise.resolve(
          jsonRes({
            rows: [
              { keys: ["paint calc"], clicks: 10, impressions: 100, ctr: 0.1, position: 2 },
              { keys: ["tile calc"], clicks: 5, impressions: 300, ctr: 0.016, position: 10 },
            ],
          }),
        );
      }),
    );
    const handler = await loadHandler({
      GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "test-token",
    });

    const r1 = await handler(req("POST", "", { action: "query", rowLimit: 0 }));
    expect(r1.status).toBe(200);
    const d1 = await r1.json();
    expect(d1.totals.clicks).toBe(15);
    expect(d1.totals.impressions).toBe(400);
    expect(d1.totals.ctr).toBeCloseTo(15 / 400);
    expect(d1.totals.position).toBeCloseTo((2 * 100 + 10 * 300) / 400);

    await handler(req("POST", "", { action: "query", rowLimit: -15 }));
    await handler(req("POST", "", { action: "query", rowLimit: 9999 }));
    await handler(req("POST", "", { action: "query", rowLimit: 42.9 }));
    await handler(req("POST", "", { action: "query", rowLimit: null }));

    await handler(req("POST", "", { action: "query", rowLimit: "abc" }));
    expect(sentLimits).toEqual([1, 1, 250, 42, 50, 50]);
  });
});
