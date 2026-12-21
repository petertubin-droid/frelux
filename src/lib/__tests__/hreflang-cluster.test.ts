import { describe, it, expect } from "vitest";
import {
  pruneHreflang,
  isSelfCanonical,
} from "../../../scripts/lib/hreflang-cluster.mjs";

const S = "https://freluxtools.com";
type Route = {
  path: string;
  robots?: string;
  canonical?: string;
  alternates?: { hreflang: string; href: string }[];
};
const cluster = (codes: string[]) => [
  { hreflang: "x-default", href: `${S}/templates/tiling/` },
  ...codes.map((c) => ({
    hreflang: `en-${c.toUpperCase()}`,
    href: `${S}/market/${c}/templates/tiling/`,
  })),
];

describe("hreflang clusters", () => {
  it("drops alternates that are noindex, canonical elsewhere or never built", () => {
    const routes: Route[] = [
      { path: "/templates/tiling", alternates: cluster(["ng", "gb", "fr"]) },
      {
        path: "/market/ng/templates/tiling",
        alternates: cluster(["ng", "gb", "fr"]),
      },
      {
        path: "/market/gb/templates/tiling",
        robots: "noindex, follow",
        canonical: `${S}/templates/tiling/`,
        alternates: cluster(["ng", "gb", "fr"]),
      },
      // fr was never built
    ];
    pruneHreflang(routes, S);
    expect(routes[0].alternates!.map((a) => a.hreflang)).toEqual([
      "x-default",
      "en-NG",
    ]);
    expect(routes[1].alternates!.map((a) => a.hreflang)).toEqual([
      "x-default",
      "en-NG",
    ]);
    expect(routes[2].alternates).toBeUndefined();
  });

  it("keeps the cluster reciprocal: every kept alternate links back", () => {
    const routes: Route[] = [
      { path: "/templates/tiling", alternates: cluster(["ng", "ke"]) },
      {
        path: "/market/ng/templates/tiling",
        alternates: cluster(["ng", "ke"]),
      },
      {
        path: "/market/ke/templates/tiling",
        alternates: cluster(["ng", "ke"]),
      },
    ];
    pruneHreflang(routes, S);
    const byUrl = new Map(routes.map((r) => [`${S}${r.path}/`, r]));
    for (const r of routes)
      for (const a of r.alternates!) {
        const back = byUrl.get(a.href)!.alternates!.map((x) => x.href);
        expect(back).toContain(`${S}${r.path}/`);
      }
  });

  it("removes a cluster that only names the page itself", () => {
    const routes: Route[] = [
      { path: "/templates/tiling", alternates: cluster(["gb"]) },
      {
        path: "/market/gb/templates/tiling",
        robots: "noindex, follow",
        alternates: cluster(["gb"]),
      },
    ];
    expect(pruneHreflang(routes, S)).toBe(4);
    expect(routes[0].alternates).toBeUndefined();
  });

  it("removes a cluster that does not reference the page itself", () => {
    const routes: Route[] = [
      {
        path: "/a",
        alternates: [
          { hreflang: "en", href: `${S}/b/` },
          { hreflang: "es", href: `${S}/c/` },
        ],
      },
      { path: "/b" },
      { path: "/c" },
    ];
    pruneHreflang(routes, S);
    expect(routes[0].alternates).toBeUndefined();
  });

  it("treats a canonical to itself, with or without a slash, as indexable", () => {
    expect(isSelfCanonical({ path: "/x", canonical: `${S}/x` }, S)).toBe(true);
    expect(isSelfCanonical({ path: "/x", canonical: `${S}/x/` }, S)).toBe(true);
    expect(isSelfCanonical({ path: "/x", canonical: `${S}/y/` }, S)).toBe(
      false,
    );
    expect(isSelfCanonical({ path: "/x", robots: "noindex, follow" }, S)).toBe(
      false,
    );
  });
});
