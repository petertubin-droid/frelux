#!/usr/bin/env node
/**
 * Deploy gate for ads.txt / app-ads.txt.
 *
 * AdSense reports "Not found" whenever its crawler cannot fetch /ads.txt, and a
 * deploy that ships without the file (or with an HTML page in its place) is the
 * one failure this repository can cause by itself. Commit 1effae90 once removed
 * the whole public/ tree, ads.txt included, before it was restored. This step
 * runs after every other build step, so a build that would publish a missing,
 * empty, HTML or wrong-publisher ads.txt fails instead of going live.
 *
 * Usage: node scripts/verify-ads-txt.mjs [distDir]
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const GOOGLE_SELLER_LINE = /^google\.com,\s*pub-(\d{16}),\s*DIRECT,\s*f08c47fec0942fa0\s*$/m;

/** Publisher id (digits only) configured for AdSense in src/config/site.ts. */
export function configuredPublisherId(root = process.cwd()) {
  const site = readFileSync(join(root, "src/config/site.ts"), "utf8");
  const m = site.match(/publisherId:\s*"ca-pub-(\d{16})"/);
  if (!m) throw new Error("src/config/site.ts has no publisherId \"ca-pub-<16 digits>\"");
  return m[1];
}

/** Returns a list of problems; empty means the file is safe to publish. */
export function checkAdsTxt(body, publisherId) {
  const problems = [];
  if (body == null) return ["file is missing"];
  if (body.length === 0) return ["file is empty"];
  if (body.charCodeAt(0) === 0xfeff) problems.push("file starts with a UTF-8 BOM");
  if (/<\s*(!doctype|html|head|body)\b/i.test(body)) problems.push("file contains HTML");
  const m = body.match(GOOGLE_SELLER_LINE);
  if (!m) problems.push("no valid google.com seller record");
  else if (m[1] !== publisherId)
    problems.push(`seller record is pub-${m[1]}, site config is pub-${publisherId}`);
  for (const line of body.split(/\r?\n/)) {
    const t = line.replace(/#.*/, "").trim();
    if (!t || /^[a-z]+=/i.test(t)) continue; // blank, comment, or variable (contact=, subdomain=)
    const fields = t.split(",").map((f) => f.trim());
    if (fields.length < 3 || !["DIRECT", "RESELLER"].includes(fields[2].toUpperCase()))
      problems.push(`malformed record: ${t}`);
  }
  return problems;
}

function main() {
  const root = process.cwd();
  const dist = process.argv[2] || "dist";
  const pub = configuredPublisherId(root);
  let failed = false;
  for (const name of ["ads.txt", "app-ads.txt"]) {
    const built = join(root, dist, name);
    const source = join(root, "public", name);
    const body = existsSync(built) ? readFileSync(built, "utf8") : null;
    const problems = checkAdsTxt(body, pub);
    if (body != null && existsSync(source) && body !== readFileSync(source, "utf8"))
      problems.push(`${dist}/${name} differs from public/${name} (a build step overwrote it)`);
    if (problems.length) {
      failed = true;
      console.error(`✖ ${dist}/${name}: ${problems.join("; ")}`);
    } else {
      console.log(`✔ ${dist}/${name}: google.com, pub-${pub}, DIRECT`);
    }
  }
  if (failed) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
