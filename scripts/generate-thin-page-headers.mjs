#!/usr/bin/env node
/**
 * Writes the thin-page section of public/_headers from scripts/lib/thin-pages.mjs.
 *
 * The list is code, the header file is generated from it, and the build fails if
 * the two disagree. That is the only way a rule about 40 URLs stays true: a
 * hand-edited header file drifts the first time someone adds a page.
 *
 * Runs before vite build, so public/_headers is copied to dist/_headers with the
 * section already in it.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  THIN_HEADER_END,
  THIN_HEADER_START,
  thinPageHeaderSection,
} from "./lib/thin-pages.mjs";

const file = "public/_headers";

/** Replace the marked section, or append it once. */
export function applyThinPageSection(text) {
  const section = thinPageHeaderSection();
  const start = text.indexOf(THIN_HEADER_START);
  if (start === -1) {
    return `${text.replace(/\s*$/, "")}\n\n${section}${THIN_HEADER_END}\n`;
  }
  const endMarker = text.indexOf(THIN_HEADER_END, start);
  if (endMarker === -1) {
    throw new Error(
      `${file}: found "${THIN_HEADER_START}" without its closing "${THIN_HEADER_END}"`,
    );
  }
  const end = endMarker + THIN_HEADER_END.length;
  return `${text.slice(0, start)}${section}${THIN_HEADER_END}${text.slice(end)}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!existsSync(file)) {
    console.error(`  ❌ thin page headers: ${file} is missing`);
    process.exit(1);
  }
  const before = readFileSync(file, "utf8");
  const after = applyThinPageSection(before);
  if (after !== before) {
    writeFileSync(file, after);
    console.log(`  ✅ ${file}: thin-page section written`);
  } else {
    console.log(`  ✅ ${file}: thin-page section already current`);
  }
}
