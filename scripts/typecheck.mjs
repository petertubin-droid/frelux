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
 */
import { spawnSync } from "node:child_process";

const requested = Number(process.env.TYPE_CHECK_HEAP_MB ?? 3072);
const heapMb = Number.isFinite(requested) && requested >= 1024 ? Math.round(requested) : 3072;
const result = spawnSync(
  process.execPath,
  [
    `--max-old-space-size=${heapMb}`,
    "node_modules/typescript/bin/tsc",
    "--noEmit",
    "-p",
    "tsconfig.app.json",
  ],
  { stdio: "inherit" },
);
if (result.error) {
  console.error(`typecheck could not start: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
