#!/usr/bin/env node
/**
 * Type check with a heap cap the host can raise.
 *
 * Netlify's 4 GB build container gives Node about 2 GB, so the cap has to be
 * explicit (3072 MB is what this tree needs) and must not be raised globally in
 * NODE_OPTIONS, which would lift it for vite and the prerender at the same time.
 * A larger machine can raise this one gate without touching the others:
 *
 *   TYPE_CHECK_HEAP_MB=8192 npm run typecheck
 *
 * The build runs `npm run typecheck:build`, which checks tsconfig.build.json:
 * the app without its test files. The full tree (tests included) outgrew 3 GB
 * on Node 20 when the 44 building types were restored, and failed CI and
 * Netlify builds with a heap out-of-memory. The app alone needs about 2.3 GB.
 * The tests are still type checked: CI's "Type check" step runs the full
 * tsconfig.app.json with a larger heap, and `npm run typecheck` does the same
 * locally.
 */
import { spawnSync } from "node:child_process";

const requested = Number(process.env.TYPE_CHECK_HEAP_MB ?? 3072);
const heapMb = Number.isFinite(requested) && requested >= 1024 ? Math.round(requested) : 3072;
const project = process.argv[2] ?? "tsconfig.app.json";
const result = spawnSync(
  process.execPath,
  [
    `--max-old-space-size=${heapMb}`,
    "node_modules/typescript/bin/tsc",
    "--noEmit",
    "-p",
    project,
  ],
  { stdio: "inherit" },
);
if (result.error) {
  console.error(`typecheck could not start: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
