#!/usr/bin/env node
/**
 * Build runner.
 *
 * The previous build was a single `&&` chain, so a Netlify failure only ever
 * reported "Build script returned non-zero exit code: N" with no indication of
 * which step produced it. This runner prints every step with its duration and
 * exit code, and fails loudly with the step name, so a deploy log is readable
 * without guesswork.
 *
 * Behaviour is otherwise identical to the old chain: same steps, same order,
 * first failure stops the build and its exit code is propagated.
 */
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import os from "node:os";
import { readdirSync } from "node:fs";

/** The build-script rule tests, named explicitly: no shell expands a glob here. */
const scriptTests = readdirSync("scripts/lib")
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => `scripts/lib/${name}`);

const steps = [
  ["verify supabase target", "node", ["scripts/verify-supabase-target.mjs"]],
  ["typecheck", "npm", ["run", "typecheck:build"]],
  ["faq prerender", "npm", ["run", "faqs:prerender"]],
  ["calculator guide prerender", "npm", ["run", "guides:prerender"]],
  ["building type prerender", "npm", ["run", "buildings:prerender"]],
  ["planning approvals prerender", "npm", ["run", "planning:prerender"]],
  ["sequence prerender", "npm", ["run", "sequences:prerender"]],
  ["project map", process.execPath, ["scripts/generate-project-map.mjs"]],
  ["vite build", process.execPath, ["node_modules/vite/bin/vite.js", "build"]],
  // Its own heap cap: the prerender writes thousands of pages and a builder's
  // default heap is sized for the container, not for this step. Measured peak
  // with production-volume data (3,856 routes) is well under 512 MB, so 2 GB is
  // headroom rather than a squeeze; raise it per-host with PRERENDER_HEAP_MB.
  [
    "page prerender",
    "node",
    [`--max-old-space-size=${process.env.PRERENDER_HEAP_MB || 2048}`, "scripts/prerender.mjs"],
  ],
  // The build's own rules decide what Google is told about the site: which URLs
  // the sitemap may advertise, which guides a category lists, whether a page is
  // an error boundary. They are pure functions under scripts/lib, and they run
  // here as well as in CI, so a deploy cannot ship a rule nobody tested.
  ["build script tests", "node", ["--test", ...scriptTests]],
  // The thin-page list is code; public/_headers is generated from it before the
  // copy into dist, so the header and the prerendered meta can never disagree.
  ["thin page headers", "node", ["scripts/generate-thin-page-headers.mjs"]],
  // Google indexed two pages titled "Something went wrong" after a build
  // captured the error boundary. The build reads what it wrote before it ships.
  ["prerender output", "node", ["scripts/verify-prerender-output.mjs"]],
  ["service worker", "node", ["scripts/generate-sw.mjs"]],
  ["sitemap", "node", ["scripts/generate-sitemap.mjs"]],
  // Google Play app: lets Chrome open the site full-screen in the Play app.
  ["asset links", "node", ["scripts/generate-assetlinks.mjs"]],
  // AdSense marks ads.txt "Not found" when a deploy ships without it; fail the
  // build instead of publishing a site with a missing or overwritten file.
  ["ads.txt", "node", ["scripts/verify-ads-txt.mjs"]],
  ["bundle budget", "node", ["scripts/check-bundle-budget.mjs"]],
  // A text box nobody can submit is invisible to the type checker and to every
  // other audit, so it gets a gate of its own before the build is called done.
  ["input actions", "node", ["scripts/audit-input-actions.mjs"]],
];

// Environment header: makes a deploy log self-explanatory when a build only
// fails on one host. Prints versions and capacities, never secret values.
const envFlags = [
  "NETLIFY",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_ANON_KEY",
  "VITE_SITE_URL",
  "NODE_ENV",
]
  .map((k) => `${k}=${process.env[k] ? "set" : "MISSING"}`)
  .join(" ");
console.log(
  `build env: node ${process.version} on ${process.platform}/${process.arch}, ` +
    `npm ${process.env.npm_config_user_agent?.match(/npm\/([\d.]+)/)?.[1] ?? "?"}, ` +
    `cpus ${os.cpus().length}, ram ${Math.round(os.totalmem() / 1024 ** 3)}GB, ` +
    `cwd ${process.cwd()}`,
);
console.log(`build env vars: ${envFlags}`);

const total = steps.length;
let failed = null;

for (let i = 0; i < steps.length; i++) {
  const [label, cmd, args] = steps[i];
  const t0 = performance.now();
  console.log(`\n▶ [${i + 1}/${total}] ${label}: ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  const secs = ((performance.now() - t0) / 1000).toFixed(1);

  if (res.error) {
    console.error(`\n✖ [${i + 1}/${total}] ${label} could not start: ${res.error.message}`);
    failed = { label, code: 1, secs };
    break;
  }
  if (res.status !== 0) {
    const signal = res.signal ? ` (killed by ${res.signal})` : "";
    console.error(
      `\n✖ [${i + 1}/${total}] ${label} FAILED after ${secs}s with exit code ${res.status}${signal}`,
    );
    if (res.signal) {
      console.error(
        "  A signal instead of an exit code usually means the runner ran out of memory or hit a hard limit.",
      );
    }
    failed = { label, code: res.status ?? 1, secs };
    break;
  }
  console.log(`✔ [${i + 1}/${total}] ${label} (${secs}s)`);
}

if (failed) {
  console.error(
    `\nBUILD FAILED at step "${failed.label}" after ${failed.secs}s (exit ${failed.code}).`,
  );
  process.exit(failed.code);
}

console.log("\nBUILD OK: all steps completed.");
