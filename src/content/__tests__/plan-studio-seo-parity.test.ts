import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PLAN_STUDIO_DESCRIPTION,
  PLAN_STUDIO_FAQS,
  PLAN_STUDIO_PATH,
  PLAN_STUDIO_TITLE,
} from "@/content/plan-studio";

const ROOT = join(__dirname, "../../..");
const prerender = readFileSync(join(ROOT, "scripts/prerender.mjs"), "utf8");
const entry = prerender.slice(
  prerender.indexOf(`path: "${PLAN_STUDIO_PATH}"`),
  prerender.indexOf('path: "/build-to-roof-estimator"'),
);

describe("Plan Studio search copy", () => {
  it("fits the result snippet", () => {
    expect(PLAN_STUDIO_TITLE.length).toBeLessThanOrEqual(60);
    expect(PLAN_STUDIO_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it("is the same in the prerendered HTML as on the page", () => {
    expect(entry.length).toBeGreaterThan(0);
    expect(entry).toContain(JSON.stringify(PLAN_STUDIO_TITLE));
    expect(entry).toContain(JSON.stringify(PLAN_STUDIO_DESCRIPTION));
    for (const faq of PLAN_STUDIO_FAQS) {
      expect(entry).toContain(JSON.stringify(faq.question));
      expect(entry).toContain(JSON.stringify(faq.answer));
    }
  });

  it("promises no single country's currency or plot names", () => {
    const copy = [
      PLAN_STUDIO_TITLE,
      PLAN_STUDIO_DESCRIPTION,
      ...PLAN_STUDIO_FAQS.flatMap((f) => [f.question, f.answer]),
    ].join(" ");
    expect(copy).not.toMatch(/naira|₦|Nigerian plot/i);
    expect(entry).not.toMatch(/naira|Nigerian plot size/i);
  });
});
