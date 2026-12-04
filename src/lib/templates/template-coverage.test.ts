/**
 * The template rule, enforced.
 *
 * Every calculator page must be registered as wired, planned or exempt. A new
 * page that is not registered fails here, which is how the shared template
 * utility stops drifting behind the catalogue.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TEMPLATE_CONSUMERS,
  templateCoverage,
  unwiredConsumers,
} from "./template-coverage";

const root = process.cwd();

function calculatorPages(): string[] {
  return readdirSync(join(root, "src/pages"))
    .filter(
      (file) =>
        /(Calculator|Estimator|TakeoffPage)\.tsx$/.test(file) &&
        !file.endsWith(".test.tsx"),
    )
    .map((file) => `src/pages/${file}`)
    .sort();
}

describe("template coverage registry", () => {
  it("registers every calculator page on disk", () => {
    const onDisk = calculatorPages();
    const registered = TEMPLATE_CONSUMERS.map((consumer) => consumer.page).sort();
    expect(registered).toEqual(onDisk);
  });

  it("registers each page once", () => {
    const pages = TEMPLATE_CONSUMERS.map((consumer) => consumer.page);
    expect(new Set(pages).size).toBe(pages.length);
  });

  it("points at files that exist and explains every status", () => {
    for (const consumer of TEMPLATE_CONSUMERS) {
      expect(existsSync(join(root, consumer.page)), consumer.page).toBe(true);
      expect(consumer.reason.trim().length, consumer.page).toBeGreaterThan(10);
    }
  });

  it("only calls a calculator wired when it imports the shared loader", () => {
    for (const consumer of TEMPLATE_CONSUMERS) {
      if (consumer.status !== "wired") continue;
      const wiredFile = consumer.wiredIn ?? consumer.page;
      expect(existsSync(join(root, wiredFile)), wiredFile).toBe(true);
      const source = readFileSync(join(root, wiredFile), "utf8");
      expect(source.includes("LoadTemplateButton"), wiredFile).toBe(true);
    }
  });

  it("reports the real split between wired and planned", () => {
    const coverage = templateCoverage();
    expect(coverage.total).toBe(TEMPLATE_CONSUMERS.length);
    expect(coverage.wired + coverage.planned + coverage.exempt).toBe(
      coverage.total,
    );
    expect(coverage.wired).toBeGreaterThanOrEqual(2);
  });

  it("lists the calculators still to migrate, so the gap is visible", () => {
    const planned = unwiredConsumers();
    expect(planned.length).toBeGreaterThan(0);
    for (const consumer of planned) {
      expect(consumer.status).toBe("planned");
    }
  });
});
