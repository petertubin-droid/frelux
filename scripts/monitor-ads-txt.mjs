#!/usr/bin/env node
/**
 * ads.txt availability monitor.
 *
 * AdSense flips ads.txt between "Authorized" and "Not found" whenever its
 * crawler gets anything other than a 200 text/plain file holding our seller
 * record. This probe fetches every host/scheme variant the crawler may try,
 * as each Google crawler identifies itself, follows redirects by hand so the
 * whole chain is recorded, and keeps the CDN and origin request ids
 * (cf-ray, x-nf-request-id) of every hop. When a flip happens, the run log is
 * the evidence: when, which URL, which user agent, which hop, which status.
 *
 * A failure is retried. A probe that fails every attempt is FAIL (exit 1). A
 * probe that fails and then recovers is FLAKY: that is the intermittent
 * behaviour we are hunting, so it is reported as a warning, and with --strict
 * it fails the run as well.
 *
 * Usage:
 *   node scripts/monitor-ads-txt.mjs [--strict] [--json report.json]
 *   MONITOR_TARGETS='["http://127.0.0.1:8080/ads.txt"]' node scripts/monitor-ads-txt.mjs
 *
 * Runs on plain Node 20+, with no dependencies, so the workflow needs no install.
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkAdsTxt, configuredPublisherId } from "./verify-ads-txt.mjs";

export const SITE_HOSTS = ["freluxtools.com", "www.freluxtools.com"];

export const DEFAULT_TARGETS = [
  "https://freluxtools.com/ads.txt",
  "http://freluxtools.com/ads.txt",
  "https://www.freluxtools.com/ads.txt",
  "http://www.freluxtools.com/ads.txt",
  "https://freluxtools.com/app-ads.txt",
];

export const CRAWLER_AGENTS = {
  "Google-adstxt": "Google-adstxt",
  Googlebot:
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mediapartners-Google": "Mediapartners-Google",
};

const ID_HEADERS = [
  "cf-ray",
  "cf-cache-status",
  "cf-mitigated",
  "x-nf-request-id",
  "server",
];
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

function finish(url, userAgent, chain, finalStatus, contentType, problems) {
  return { url, userAgent, chain, finalStatus, contentType, problems };
}

/**
 * Fetches `url` once, following redirects manually. Returns the full chain and
 * the list of problems with the final answer (empty list = healthy).
 */
export async function probeOnce(url, userAgent, opts) {
  const {
    publisherId,
    timeoutMs = 20000,
    maxRedirects = 5,
    allowedHosts,
  } = opts;
  const chain = [];
  const problems = [];
  const expectedFile = new URL(url).pathname;
  let current = url;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    let res;
    try {
      res = await fetch(current, {
        redirect: "manual",
        headers: { "User-Agent": userAgent, Accept: "text/plain,*/*;q=0.8" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const reason =
        err?.name === "TimeoutError"
          ? `timed out after ${timeoutMs} ms`
          : String(err?.cause?.code || err?.message || err);
      chain.push({ url: current, status: null, error: reason });
      problems.push(`request to ${current} failed: ${reason}`);
      return finish(url, userAgent, chain, null, null, problems);
    }
    const ids = {};
    for (const h of ID_HEADERS) {
      const v = res.headers.get(h);
      if (v) ids[h] = v;
    }
    const location = res.headers.get("location");
    chain.push({
      url: current,
      status: res.status,
      ...(location ? { location } : {}),
      ...ids,
    });

    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      const next = new URL(location, current);
      let why = null;
      if (allowedHosts && !allowedHosts.includes(next.hostname))
        why = "redirect leaves the site";
      else if (next.pathname !== expectedFile)
        why = "redirect changes the file path";
      else if (chain.some((c) => c.url === next.href)) why = "redirect loop";
      if (why) {
        problems.push(`${why}: ${current} -> ${next.href}`);
        return finish(url, userAgent, chain, res.status, null, problems);
      }
      current = next.href;
      continue;
    }

    const contentType = res.headers.get("content-type");
    const body = await res.text();
    if (res.status !== 200) {
      const mitigated = ids["cf-mitigated"]
        ? ` (Cloudflare ${ids["cf-mitigated"]})`
        : "";
      problems.push(`final status ${res.status}${mitigated}`);
    }
    if (!/^text\/plain\b/i.test(contentType ?? "")) {
      problems.push(
        `content-type is ${contentType ?? "missing"}, not text/plain`,
      );
    }
    if (res.status === 200) problems.push(...checkAdsTxt(body, publisherId));
    const finalUrl = new URL(current);
    if (finalUrl.protocol !== "https:" && !LOCAL_HOSTS.has(finalUrl.hostname)) {
      problems.push(`final answer was not served over https (${current})`);
    }
    return finish(url, userAgent, chain, res.status, contentType, problems);
  }

  problems.push(`more than ${maxRedirects} redirects`);
  return finish(url, userAgent, chain, null, null, problems);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Probes with retries; classifies the result as ok, flaky or fail. */
export async function probe(url, agentName, userAgent, opts) {
  const { retries = 2, retryDelayMs = 5000 } = opts;
  const attempts = [];
  for (let i = 0; i <= retries; i++) {
    const at = new Date().toISOString();
    const r = await probeOnce(url, userAgent, opts);
    attempts.push({ at, ...r });
    if (r.problems.length === 0) break;
    if (i < retries) await sleep(retryDelayMs * (i + 1));
  }
  const last = attempts[attempts.length - 1];
  const result = last.problems.length
    ? "fail"
    : attempts.length > 1
      ? "flaky"
      : "ok";
  return { url, agent: agentName, result, attempts };
}

export async function runMonitor({
  targets = DEFAULT_TARGETS,
  agents = CRAWLER_AGENTS,
  publisherId,
  allowedHosts = SITE_HOSTS,
  ...opts
}) {
  if (!/^\d{16}$/.test(String(publisherId)))
    throw new Error(`invalid publisher id: ${publisherId}`);
  const probes = [];
  for (const url of targets) {
    for (const [name, ua] of Object.entries(agents)) {
      probes.push(
        await probe(url, name, ua, { publisherId, allowedHosts, ...opts }),
      );
    }
  }
  const count = (k) => probes.filter((p) => p.result === k).length;
  return {
    checkedAt: new Date().toISOString(),
    publisherId,
    summary: {
      total: probes.length,
      ok: count("ok"),
      flaky: count("flaky"),
      fail: count("fail"),
    },
    probes,
  };
}

function hopLine(h) {
  if (h.error) return `${h.url} -> ERROR ${h.error}`;
  const ids = ["cf-ray", "x-nf-request-id", "cf-mitigated"]
    .filter((k) => h[k])
    .map((k) => `${k}=${h[k]}`)
    .join(" ");
  return `${h.url} -> ${h.status}${h.location ? ` (Location: ${h.location})` : ""}${ids ? ` [${ids}]` : ""}`;
}

/** Human-readable report; also used for the GitHub job summary. */
export function formatReport(report) {
  const { total, ok, flaky, fail } = report.summary;
  const lines = [
    `ads.txt monitor ${report.checkedAt}: ${ok}/${total} ok, ${flaky} flaky, ${fail} failed (pub-${report.publisherId})`,
  ];
  for (const p of report.probes) {
    const last = p.attempts[p.attempts.length - 1];
    lines.push(
      `${p.result.toUpperCase().padEnd(5)} ${p.url} [${p.agent}] -> ${last.finalStatus ?? "no answer"} after ${Math.max(0, last.chain.length - 1)} redirect(s)`,
    );
    if (p.result === "ok") continue;
    p.attempts.forEach((a, i) => {
      lines.push(
        `      attempt ${i + 1} at ${a.at}: ${a.problems.length ? a.problems.join("; ") : "ok"}`,
      );
      for (const h of a.chain) lines.push(`        ${hopLine(h)}`);
    });
  }
  return lines.join("\n");
}

export function exitCodeFor(report, strict) {
  if (report.summary.fail > 0) return 1;
  if (strict && report.summary.flaky > 0) return 1;
  return 0;
}

function parseArgs(argv) {
  const args = { strict: false, json: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--strict") args.strict = true;
    else if (argv[i] === "--json") args.json = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = process.env;
  const report = await runMonitor({
    targets: env.MONITOR_TARGETS
      ? JSON.parse(env.MONITOR_TARGETS)
      : DEFAULT_TARGETS,
    allowedHosts: env.MONITOR_ALLOWED_HOSTS
      ? JSON.parse(env.MONITOR_ALLOWED_HOSTS)
      : SITE_HOSTS,
    publisherId: env.MONITOR_PUBLISHER_ID || configuredPublisherId(),
    timeoutMs: Number(env.MONITOR_TIMEOUT_MS || 20000),
    retries: Number(env.MONITOR_RETRIES ?? 2),
    retryDelayMs: Number(env.MONITOR_RETRY_DELAY_MS ?? 5000),
  });
  const text = formatReport(report);
  console.log(text);
  if (args.json)
    writeFileSync(args.json, JSON.stringify(report, null, 2) + "\n");
  if (env.GITHUB_ACTIONS) {
    for (const p of report.probes) {
      if (p.result === "ok") continue;
      const level = p.result === "fail" ? "error" : "warning";
      const why =
        p.result === "fail"
          ? p.attempts[p.attempts.length - 1].problems.join("; ")
          : `${p.attempts[0].problems.join("; ")} (recovered on retry)`;
      console.log(
        `::${level} title=ads.txt ${p.result}::${p.url} [${p.agent}] ${why}`,
      );
    }
    if (env.GITHUB_STEP_SUMMARY)
      appendFileSync(env.GITHUB_STEP_SUMMARY, "```\n" + text + "\n```\n");
  }
  process.exitCode = exitCodeFor(report, args.strict);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 2;
  });
}
