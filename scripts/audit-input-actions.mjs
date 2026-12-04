#!/usr/bin/env node
/**
 * Input action audit.
 *
 * A free-text box with no visible way to submit it reads as a broken page: the
 * visitor types, nothing obvious happens, and they leave. This walks the pages
 * and components, finds every free-text control, and separates three cases:
 *
 *   - no action:   no button, no form, no Enter handler, and nothing derived
 *                  from the typed value. A dead box. Fails the audit.
 *   - live only:   the value drives a result that updates as you type, so a
 *                  button would be decoration rather than the only way in.
 *                  Reported, not failed.
 *   - shared input primitives: the action belongs to the parent that renders
 *                  them, so they are skipped.
 *
 * Usage: node scripts/audit-input-actions.mjs [--json]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['src/pages', 'src/components'];
const SKIP = /(\.test\.|\.spec\.|__tests__)/;
const PRIMITIVE =
  /(components\/ui\/shadcn\/|components\/estimation\/CalculatorInput\.tsx|components\/measurement\/DimensionalInput\.tsx)/;
const TEXT_INPUT = /<input\b[^>]*>/g;
const NON_TEXT_TYPE =
  /type=["'](?:checkbox|radio|file|hidden|date|time|datetime-local|month|week|color|range|number|password|submit|button|reset|image)["']/;
const BUTTON = /<button\b|<Button\b|<AdminButton\b/g;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (full.endsWith('.tsx') && !SKIP.test(full)) out.push(full);
  }
  return out;
}

const dead = [];
const live = [];

for (const file of ROOTS.flatMap((root) => walk(root))) {
  if (PRIMITIVE.test(file)) continue;
  const src = readFileSync(file, 'utf8');
  const textareas = (src.match(/<textarea\b/g) || []).length;
  const inputs = (src.match(TEXT_INPUT) || []).filter(
    (tag) => !NON_TEXT_TYPE.test(tag),
  ).length;
  const controls = textareas + inputs;
  if (controls === 0) continue;

  const buttons = (src.match(BUTTON) || []).length;
  const form = /<form\b/.test(src);
  const enter = /onKeyDown[\s\S]{0,240}?(Enter|"Enter")/.test(src);

  // A prompt box is the whole page, so it owes the visitor a button even when
  // the reading updates live: typing into a large box and seeing nothing to
  // press is the exact complaint this audit exists to prevent.
  const promptBox = textareas > 0 && !/src\/pages\/admin|src\/components\/admin/.test(file);
  if (buttons > 0 || form || enter) continue;
  if (promptBox) {
    dead.push({ file, controls, why: "prompt box with no submit button" });
    continue;
  }

  // Nothing to press. Is the value at least read back as the visitor types?
  const derives =
    /useMemo\(/.test(src) ||
    /useEffect\(/.test(src) ||
    /\{\s*\w*(query|search|text|value|input|description)\w*\s*\.trim\(\)\s*&&/.test(
      src,
    ) ||
    /\bresults?\b/.test(src);

  const entry = { file, controls };
  if (derives) live.push(entry);
  else dead.push(entry);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ dead, live }, null, 2));
} else {
  console.log(`text controls with no action: ${dead.length}`);
  for (const f of dead) console.log(`  DEAD ${f.file} (${f.controls})`);
  console.log(`text controls answered live, no button needed: ${live.length}`);
  for (const f of live) console.log(`  live ${f.file} (${f.controls})`);
}
process.exitCode = dead.length ? 1 : 0;
