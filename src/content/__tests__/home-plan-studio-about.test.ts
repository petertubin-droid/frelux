import { describe, expect, it } from "vitest";

import { PLAN_STUDIO_ABOUT } from "@/content/plan-studio";
import { HOME_PLAN_STUDIO_ABOUT_HTML, seoContentMap } from "../../../scripts/seo-content-map.mjs";

describe("About Plan Studio on the homepage", () => {
  it("prerenders the same scope and method as the Plan Studio page", () => {
    expect(HOME_PLAN_STUDIO_ABOUT_HTML).toContain(PLAN_STUDIO_ABOUT.scope);
    expect(HOME_PLAN_STUDIO_ABOUT_HTML).toContain(
      PLAN_STUDIO_ABOUT.methodology ?? "",
    );
    expect(HOME_PLAN_STUDIO_ABOUT_HTML).toContain(
      PLAN_STUDIO_ABOUT.methodologyHeading ?? "",
    );
    expect(HOME_PLAN_STUDIO_ABOUT_HTML).toContain(
      'href="/plan-studio/#studio-about"',
    );
  });

  it("is part of the homepage's prerendered content", () => {
    expect(seoContentMap["/"]).toContain(HOME_PLAN_STUDIO_ABOUT_HTML);
  });
});
