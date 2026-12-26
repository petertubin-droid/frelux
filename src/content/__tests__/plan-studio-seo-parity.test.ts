import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PLAN_STUDIO_ABOUT,
  PLAN_STUDIO_DESCRIPTION,
  PLAN_STUDIO_FAQS,
  PLAN_STUDIO_FEATURE_LIST,
  PLAN_STUDIO_KEYWORDS,
  PLAN_STUDIO_PATH,
  PLAN_STUDIO_TITLE,
} from "@/content/plan-studio";
import {
  PLAN_STUDIO_GESTURES,
  tutorialSteps,
} from "@/content/plan-studio-tutorial";

const ROOT = join(__dirname, "../../..");
const prerender = readFileSync(join(ROOT, "scripts/prerender.mjs"), "utf8");

// The entry is JavaScript source: a single-quoted string writes an apostrophe
// as \', which is not part of the HTML a crawler reads, so unescape it.
const entry = prerender
  .slice(
    prerender.indexOf(`path: "${PLAN_STUDIO_PATH}"`),
    prerender.indexOf('path: "/build-to-roof-estimator"'),
  )
  .replace(/\\'/g, "'");

describe("Plan Studio search copy", () => {
  it("fits the result snippet", () => {
    expect(PLAN_STUDIO_TITLE.length).toBeLessThanOrEqual(60);
    expect(PLAN_STUDIO_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it("is the same in the prerendered HTML as on the page", () => {
    expect(entry.length).toBeGreaterThan(0);
    expect(entry).toContain(JSON.stringify(PLAN_STUDIO_TITLE));
    expect(entry).toContain(JSON.stringify(PLAN_STUDIO_DESCRIPTION));
    expect(entry).toContain(JSON.stringify(PLAN_STUDIO_KEYWORDS));
    expect(entry).toContain("About This Tool &amp; Methodology");
    expect(entry).toContain(PLAN_STUDIO_ABOUT.scope.replace(/'/g, "'"));
    expect(entry).toContain(PLAN_STUDIO_ABOUT.inputs);
    expect(entry).toContain(PLAN_STUDIO_ABOUT.result);
    for (const faq of PLAN_STUDIO_FAQS) {
      expect(entry).toContain(JSON.stringify(faq.question));
      expect(entry).toContain(JSON.stringify(faq.answer));
    }
    for (const feat of PLAN_STUDIO_FEATURE_LIST) {
      expect(entry).toContain(JSON.stringify(feat));
    }
    expect(entry).toContain('priceCurrency: "USD"');
    expect(entry).not.toContain('"@type": "HowTo"');
  });

  it("promises no single country's currency or plot names", () => {
    const copy = [
      PLAN_STUDIO_TITLE,
      PLAN_STUDIO_DESCRIPTION,
      PLAN_STUDIO_KEYWORDS,
      PLAN_STUDIO_ABOUT.scope,
      PLAN_STUDIO_ABOUT.inputs,
      PLAN_STUDIO_ABOUT.result,
      PLAN_STUDIO_ABOUT.methodology ?? "",
      ...(PLAN_STUDIO_ABOUT.verifiedAssumptions ?? []),
      ...PLAN_STUDIO_FAQS.flatMap((f) => [f.question, f.answer]),
    ].join(" ");
    expect(copy).not.toMatch(/naira|₦|Nigerian plot/i);
    expect(entry).not.toMatch(/naira|Nigerian plot size/i);
  });

  it("contains no unintended em dashes in user-facing copy", () => {
    const copy = [
      PLAN_STUDIO_TITLE,
      PLAN_STUDIO_DESCRIPTION,
      PLAN_STUDIO_ABOUT.scope,
      PLAN_STUDIO_ABOUT.inputs,
      PLAN_STUDIO_ABOUT.result,
      PLAN_STUDIO_ABOUT.methodology ?? "",
      ...(PLAN_STUDIO_ABOUT.verifiedAssumptions ?? []),
      ...PLAN_STUDIO_FAQS.flatMap((f) => [f.question, f.answer]),
    ].join(" ");
    expect(copy).not.toContain("—");
  });

  it("carries the tutorial a crawler can read, step for step", () => {
    const html = (text: string) =>
      JSON.stringify(text.replace(/&/g, "&amp;").replace(/</g, "&lt;")).slice(
        1,
        -1,
      );
    expect(entry).toContain("Tutorial: using Plan Studio step by step");
    for (const step of tutorialSteps("desktop")) {
      expect(entry).toContain(html(step.title));
      expect(entry).toContain(html(step.desktop));
    }
    for (const step of tutorialSteps("touch").filter(
      (s) => s.only === "touch",
    )) {
      expect(entry).toContain(html(step.touch));
    }
    for (const gesture of PLAN_STUDIO_GESTURES) {
      expect(entry).toContain(html(gesture.action));
    }
  });
});
