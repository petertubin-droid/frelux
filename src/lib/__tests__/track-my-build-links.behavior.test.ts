import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TRACK_MY_BUILD_LEADS,
  trackMyBuildHtml,
  trackMyBuildLeadFor,
} from "../../../scripts/lib/track-my-build-links.mjs";
import { buildingTypeRoutes } from "../../../scripts/generated/building-types.mjs";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const LINK = '<a href="/track-my-build/">Track My Build</a>';

describe("Track My Build contextual links: wording", () => {
  it("covers the cost calculators and the plan library, and nothing else by accident", () => {
    expect(Object.keys(TRACK_MY_BUILD_LEADS).sort()).toEqual(
      [
        "/boq-generator",
        "/cash-flow-timeline",
        "/construction-sequence",
        "/design-plans",
        "/diaspora-budget-tracker",
        "/foundation",
      ].sort(),
    );
    expect(trackMyBuildLeadFor("/paint-calculator")).toBeNull();
    expect(trackMyBuildHtml("/paint-calculator")).toBe("");
  });

  it("reads the same with or without a trailing slash", () => {
    expect(trackMyBuildLeadFor("/boq-generator/")).toBe(TRACK_MY_BUILD_LEADS["/boq-generator"]);
  });

  it("names the house on a building type page, with the right article", () => {
    expect(trackMyBuildLeadFor("/building-types/3br-bungalow", "3 Bedroom Bungalow")).toMatch(
      /^Building a 3 bedroom bungalow\?/,
    );
    expect(trackMyBuildLeadFor("/building-types/x", "Estate House")).toMatch(/^Building an estate house\?/);
    expect(trackMyBuildLeadFor("/building-types/3br-bungalow")).toBeNull();
  });

  it("gives crawlers a followable link that ends the sentence", () => {
    expect(trackMyBuildHtml("/foundation")).toBe(`<p>${TRACK_MY_BUILD_LEADS["/foundation"]} ${LINK}.</p>`);
  });
});

describe("Track My Build contextual links: prerendered pages", () => {
  const byPath = new Map(buildingTypeRoutes.map((r: { path: string; content: string }) => [r.path, r.content]));

  it("every house page's static copy carries its own link", () => {
    const houses = BUILDING_TYPE_CATALOGUE.filter((t) => t.residential);
    expect(houses.length).toBeGreaterThan(0);
    for (const type of houses) {
      const html = byPath.get(`/building-types/${type.key}`) ?? "";
      expect(html, type.key).toContain(trackMyBuildHtml(`/building-types/${type.key}`, type.label));
    }
  });

  it("a non-residential type's static copy carries none", () => {
    const office = BUILDING_TYPE_CATALOGUE.find((t) => !t.residential)!;
    expect(byPath.get(`/building-types/${office.key}`)).not.toContain(LINK);
  });

  it("the prerender adds the link to the calculator and plan library pages", () => {
    const prerender = read("scripts/prerender.mjs");
    expect(prerender).toContain('import { trackMyBuildHtml } from "./lib/track-my-build-links.mjs";');
    expect(prerender).toMatch(/const trackBlock = trackMyBuildHtml\(route\.path\);/);
    expect(prerender).toMatch(/withHeading\(route, withTrack\)/);
  });
});
