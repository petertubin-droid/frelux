import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CRAWLER_AGENTS,
  DEFAULT_TARGETS,
  exitCodeFor,
  formatReport,
} from "../../scripts/monitor-ads-txt.mjs";
import { configuredPublisherId } from "../../scripts/verify-ads-txt.mjs";

/**
 * Behavioural tests: every scenario runs the real monitor against a real local
 * HTTP server that reproduces one way a crawler can be turned away.
 *
 * The test DOM replaces fetch with an inert stub (src/test/setup.ts), so the
 * monitor's functions run in a plain Node child process with the real fetch,
 * exactly as the workflow runs them. The servers stay in this process.
 */
function inNode<T>(fn: string, ...args: unknown[]): Promise<T> {
  const code = `import * as m from "./scripts/monitor-ads-txt.mjs";
const r = await m[${JSON.stringify(fn)}](...${JSON.stringify(args)});
process.stdout.write(JSON.stringify(r));`;
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", code]);
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (c) =>
      c === 0 ? resolve(JSON.parse(out) as T) : reject(new Error(err)),
    );
  });
}
type Hop = Record<string, string | number | null>;
type Once = { problems: string[]; finalStatus: number | null; chain: Hop[] };
type Probe = { result: string; attempts: Once[] };
const probeOnce = (url: string, ua: string, o: object) =>
  inNode<Once>("probeOnce", url, ua, o);
const probe = (url: string, name: string, ua: string, o: object) =>
  inNode<Probe>("probe", url, name, ua, o);
const runMonitor = (o: object) => inNode<any>("runMonitor", o);

const pub = configuredPublisherId();
const ADS = `google.com, pub-${pub}, DIRECT, f08c47fec0942fa0\n`;
const HTML = "<!doctype html><html><body>Page not found</body></html>";

type Handler = (req: IncomingMessage, res: ServerResponse, hit: number) => void;
const routes = new Map<string, Handler>();
const hits = new Map<string, number>();
const seenAgents: string[] = [];
let server: Server;
let other: Server;
let base = "";
let otherBase = "";

function text(
  res: ServerResponse,
  status: number,
  body: string,
  type = "text/plain; charset=utf-8",
  extra = {},
) {
  res.writeHead(status, { "Content-Type": type, ...extra });
  res.end(body);
}
function redirect(res: ServerResponse, to: string, status = 301) {
  res.writeHead(status, { Location: to, "Content-Type": "text/html" });
  res.end("moved");
}
const listen = (s: Server) =>
  new Promise<string>((r) =>
    s.listen(0, "127.0.0.1", () =>
      r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`),
    ),
  );

beforeAll(async () => {
  server = createServer((req, res) => {
    const key = (req.url ?? "/").split("?")[0].split("/")[1] ?? "";
    const n = (hits.get(key) ?? 0) + 1;
    hits.set(key, n);
    seenAgents.push(String(req.headers["user-agent"]));
    const h = routes.get(key);
    if (h) h(req, res, n);
    else text(res, 404, HTML, "text/html; charset=UTF-8");
  });
  base = await listen(server);
  // A second origin stands in for the apex host a www/http redirect lands on.
  other = createServer((req, res) => {
    if (req.url === "/canonical/ads.txt")
      text(res, 200, ADS, "text/plain; charset=utf-8", {
        "cf-ray": "apex-ray-1",
      });
    else text(res, 404, HTML, "text/html");
  });
  otherBase = await listen(other);

  routes.set("ok", (_q, r) =>
    text(r, 200, ADS, "text/plain; charset=utf-8", {
      "cf-ray": "ray-ok",
      "x-nf-request-id": "nf-ok",
    }),
  );
  routes.set("canonical", (_q, r) =>
    redirect(r, `${otherBase}/canonical/ads.txt`),
  );
  routes.set("missing", (_q, r) =>
    text(r, 404, HTML, "text/html; charset=UTF-8"),
  );
  routes.set("challenge", (_q, r) =>
    text(r, 403, "<html>Just a moment...</html>", "text/html", {
      "cf-mitigated": "challenge",
      "cf-ray": "ray-chal",
    }),
  );
  routes.set("spa", (_q, r) => text(r, 200, HTML, "text/html; charset=UTF-8"));
  routes.set("spa-plain", (_q, r) => text(r, 200, HTML));
  routes.set("wrongpub", (_q, r) =>
    text(r, 200, ADS.replace(pub, "1111111111111111")),
  );
  routes.set("flaky", (_q, r, n) =>
    n === 1 ? text(r, 503, "origin unreachable") : text(r, 200, ADS),
  );
  routes.set("loop", (_q, r) => redirect(r, `${base}/loop/ads.txt`));
  routes.set("offsite", (_q, r) => redirect(r, "https://example.com/ads.txt"));
  routes.set("pathchange", (_q, r) => redirect(r, `${base}/`));
  routes.set("hops", (q, r) => {
    const i = Number(new URL(q.url ?? "", base).searchParams.get("i") ?? 0);
    redirect(r, `${base}/hops/ads.txt?i=${i + 1}`, 302);
  });
  routes.set("slow", (_q, r) => setTimeout(() => text(r, 200, ADS), 1500));
});

afterAll(() => {
  server.close();
  other.close();
});

const opts = () => ({
  publisherId: pub,
  allowedHosts: ["127.0.0.1"],
  // The server is local, so only a busy machine makes it slow: allow for
  // that. The timeout case sets its own 500 ms limit below.
  timeoutMs: 15_000,
  retries: 2,
  retryDelayMs: 10,
});
const UA = CRAWLER_AGENTS.Googlebot;

describe("ads.txt monitor: healthy answers", () => {
  it("passes a direct 200 text/plain file with our seller record and keeps the CDN ids", async () => {
    const r = await probeOnce(`${base}/ok/ads.txt`, UA, opts());
    expect(r.problems).toEqual([]);
    expect(r.finalStatus).toBe(200);
    expect(r.chain).toEqual([
      expect.objectContaining({
        status: 200,
        "cf-ray": "ray-ok",
        "x-nf-request-id": "nf-ok",
      }),
    ]);
  });

  it("follows a cross-host redirect to the canonical file and records every hop", async () => {
    const r = await probeOnce(`${base}/canonical/ads.txt`, UA, opts());
    expect(r.problems).toEqual([]);
    expect(r.chain.map((h) => h.status)).toEqual([301, 200]);
    expect(r.chain[0].location).toBe(`${otherBase}/canonical/ads.txt`);
    expect(r.chain[1]["cf-ray"]).toBe("apex-ray-1");
  });

  it("sends each Google crawler's own user agent", async () => {
    seenAgents.length = 0;
    await runMonitor({ ...opts(), targets: [`${base}/ok/ads.txt`] });
    expect(seenAgents).toEqual(Object.values(CRAWLER_AGENTS));
  });
});

describe("ads.txt monitor: every way a crawler gets turned away", () => {
  it.each([
    ["a missing file (real 404)", "missing", /final status 404/],
    [
      "a Cloudflare challenge",
      "challenge",
      /final status 403 \(Cloudflare challenge\)/,
    ],
    ["the SPA page served as 200", "spa", /content-type is text\/html/],
    ["HTML served as text/plain", "spa-plain", /file contains HTML/],
    [
      "a different publisher id",
      "wrongpub",
      /seller record is pub-1111111111111111/,
    ],
    ["a redirect loop", "loop", /redirect loop/],
    ["a redirect off the site", "offsite", /redirect leaves the site/],
    [
      "a redirect to another path",
      "pathchange",
      /redirect changes the file path/,
    ],
    ["endless redirects", "hops", /more than 5 redirects/],
    ["a timeout", "slow", /timed out after 500 ms/],
  ])("fails on %s", async (_label, route, why) => {
    // Generous timeout for every case except the timeout case itself.
    const r = await probeOnce(`${base}/${route}/ads.txt`, UA, {
      ...opts(),
      ...(route === "slow" ? { timeoutMs: 500 } : {}),
    });
    expect(r.problems.join("; ")).toMatch(why);
  });

  it("fails when nothing answers at all", async () => {
    const dead = createServer();
    const url = await listen(dead);
    dead.close();
    const r = await probeOnce(`${url}/ads.txt`, UA, opts());
    expect(r.problems[0]).toMatch(/request to .* failed: ECONNREFUSED/);
  });
});

describe("ads.txt monitor: intermittent failures", () => {
  it("retries and classifies a failure that recovers as FLAKY, keeping the failed attempt", async () => {
    hits.delete("flaky");
    const p = await probe(`${base}/flaky/ads.txt`, "Googlebot", UA, opts());
    expect(p.result).toBe("flaky");
    expect(p.attempts).toHaveLength(2);
    expect(p.attempts[0].problems).toContain("final status 503");
    expect(p.attempts[1].problems).toEqual([]);
  });

  it("classifies a failure on every attempt as FAIL", async () => {
    const p = await probe(`${base}/missing/ads.txt`, "Googlebot", UA, opts());
    expect(p.result).toBe("fail");
    expect(p.attempts).toHaveLength(3);
  });

  it("exits 1 on FAIL, 0 on FLAKY, and 1 on FLAKY with --strict", () => {
    const rep = (fail: number, flaky: number) => ({
      summary: { total: 3, ok: 3 - fail - flaky, fail, flaky },
    });
    expect(exitCodeFor(rep(0, 0), false)).toBe(0);
    expect(exitCodeFor(rep(1, 0), false)).toBe(1);
    expect(exitCodeFor(rep(0, 1), false)).toBe(0);
    expect(exitCodeFor(rep(0, 1), true)).toBe(1);
  });

  it("puts the time, problem and every hop with its ids in the report", async () => {
    const report = await runMonitor({
      ...opts(),
      retries: 0,
      targets: [`${base}/challenge/ads.txt`],
      agents: { Googlebot: UA },
    });
    const out = formatReport(report);
    expect(out).toMatch(/0\/1 ok, 0 flaky, 1 failed/);
    expect(out).toMatch(/attempt 1 at \d{4}-\d\d-\d\dT/);
    expect(out).toContain("cf-ray=ray-chal");
    expect(out).toContain("cf-mitigated=challenge");
  });
});

function runCli(env: Record<string, string>, args: string[] = []) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const child = spawn(
      process.execPath,
      ["scripts/monitor-ads-txt.mjs", ...args],
      {
        env: {
          ...process.env,
          MONITOR_RETRY_DELAY_MS: "10",
          MONITOR_TIMEOUT_MS: "5000",
          ...env,
        },
      },
    );
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ code, out }));
  });
}

describe("ads.txt monitor: command line, as the workflow runs it", () => {
  it("exits 0 and writes a JSON report when every probe passes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "adsmon-"));
    const json = join(dir, "r.json");
    const { code, out } = await runCli(
      {
        MONITOR_TARGETS: JSON.stringify([`${base}/ok/ads.txt`]),
        MONITOR_ALLOWED_HOSTS: '["127.0.0.1"]',
      },
      ["--json", json],
    );
    expect(code).toBe(0);
    expect(out).toMatch(/3\/3 ok/);
    const report = JSON.parse(readFileSync(json, "utf8"));
    expect(report.summary).toEqual({ total: 3, ok: 3, flaky: 0, fail: 0 });
  });

  it("exits 1 with GitHub error annotations and a job summary when a probe fails", async () => {
    const dir = mkdtempSync(join(tmpdir(), "adsmon-"));
    const summary = join(dir, "summary.md");
    const { code, out } = await runCli({
      MONITOR_TARGETS: JSON.stringify([`${base}/missing/ads.txt`]),
      MONITOR_ALLOWED_HOSTS: '["127.0.0.1"]',
      MONITOR_RETRIES: "0",
      GITHUB_ACTIONS: "true",
      GITHUB_STEP_SUMMARY: summary,
    });
    expect(code).toBe(1);
    expect(out).toMatch(
      /::error title=ads\.txt fail::.*\/missing\/ads\.txt \[Googlebot\] final status 404/,
    );
    expect(existsSync(summary) && readFileSync(summary, "utf8")).toMatch(
      /0\/3 ok, 0 flaky, 3 failed/,
    );
  });

  it("warns on a recovered failure and fails it only with --strict", async () => {
    const env = {
      MONITOR_TARGETS: JSON.stringify([`${base}/flaky/ads.txt`]),
      MONITOR_ALLOWED_HOSTS: '["127.0.0.1"]',
      GITHUB_ACTIONS: "true",
    };
    hits.delete("flaky");
    const soft = await runCli(env);
    expect(soft.code).toBe(0);
    expect(soft.out).toMatch(
      /::warning title=ads\.txt flaky::.*final status 503 \(recovered on retry\)/,
    );
    hits.delete("flaky");
    const strict = await runCli(env, ["--strict"]);
    expect(strict.code).toBe(1);
  });
});

describe("ads.txt monitor: production targets and schedule", () => {
  it("checks all four host/scheme variants and app-ads.txt", () => {
    expect(DEFAULT_TARGETS).toEqual([
      "https://freluxtools.com/ads.txt",
      "http://freluxtools.com/ads.txt",
      "https://www.freluxtools.com/ads.txt",
      "http://www.freluxtools.com/ads.txt",
      "https://freluxtools.com/app-ads.txt",
    ]);
  });

  it("runs every 30 minutes, read-only, with every file the script imports checked out", () => {
    const wf = readFileSync(".github/workflows/ads-txt-monitor.yml", "utf8");
    expect(wf).toContain('cron: "*/30 * * * *"');
    expect(wf).toContain("workflow_dispatch:");
    expect(wf).toMatch(/permissions:\n\s+contents: read/);
    expect(wf).toContain(
      "node scripts/monitor-ads-txt.mjs --json ads-txt-report.json",
    );
    const script = readFileSync("scripts/monitor-ads-txt.mjs", "utf8");
    const imports = [...script.matchAll(/from "\.\/([^"]+)"/g)].map(
      (m) => `scripts/${m[1]}`,
    );
    for (const f of [
      "scripts/monitor-ads-txt.mjs",
      ...imports,
      "src/config/site.ts",
    ])
      expect(wf).toContain(f);
    expect(script).not.toMatch(/from "(?!node:|\.\/)/); // no npm dependencies: the job does not install
  });
});
