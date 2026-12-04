#!/usr/bin/env node
/**
 * Which calculator pages explain their inputs?
 *
 * A page counts as guided when at least one of its fields carries a helper:
 * the `help` prop the shared specialty fields accept, a `FieldHelper`, or the
 * `MixRatioField` control. Everything else renders a bare input and leaves a
 * newcomer to guess, which is the failure this audit exists to shrink.
 *
 * Run with --json for the release gate in src/config/input-guidance.test.ts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PAGES = "src/pages";

/** Files that render inputs but are not calculators: forms, admin, auth. */
const NOT_A_CALCULATOR = new Set([
  "Contact.tsx",
  "Login.tsx",
  "MyProjects.tsx",
  "QuoteCheck.tsx",
  "CodeReference.tsx",
  "Colors.tsx",
  "CompareColors.tsx",
  "FieldSync.tsx",
]);

const GUIDED_MARKERS = [
  /\bhelp="/, // a registry key passed to a field
  /guidance="/, // a helper rendered with a key
  /<FieldHelper/, // the helper rendered directly
  /<MixRatioField/, // the mix control explains itself
  /<GuidedField/,
];

function pageFiles() {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (!entry.name.endsWith(".tsx")) continue;
      if (/\.test\.tsx$/.test(entry.name)) continue;
      out.push(path);
    }
  };
  walk(PAGES);
  return out;
}

const report = { guided: [], unguided: [] };

for (const path of pageFiles()) {
  const name = path.slice(PAGES.length + 1);
  if (NOT_A_CALCULATOR.has(name)) continue;
  if (name.startsWith("admin/") || name.startsWith("studio/")) continue;
  if (name.startsWith("worker-channels/")) continue;

  const source = readFileSync(path, "utf8");
  // A description box is not a quantity: it needs an example, not an
  // explanation of a unit, and it never blocks a calculation. Only pages that
  // ask for a figure are counted.
  const rendersInputs =
    source.includes('type="number"') ||
    source.includes("calculators/SpecialtyFields") ||
    source.includes("SpecialtyFields");
  if (!rendersInputs) continue;

  const guided = GUIDED_MARKERS.some((marker) => marker.test(source));
  (guided ? report.guided : report.unguided).push(name);
}

report.guided.sort();
report.unguided.sort();

if (process.argv.includes("--json")) {
  process.stdout.write(JSON.stringify(report, null, 2));
} else {
  console.log(`guided:   ${report.guided.length}`);
  for (const page of report.guided) console.log(`  + ${page}`);
  console.log(`unguided: ${report.unguided.length}`);
  for (const page of report.unguided) console.log(`  - ${page}`);
}
