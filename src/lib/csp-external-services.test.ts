import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards the CSP origins that the live exchange-rate feed and Google's ad
 * quality checks need. Both were silently blocked in production: the FX
 * fetch fell back to stale recorded rates, and AdSense's traffic-quality
 * pings (ep1/ep2.adtrafficquality.google) and consent messages were refused.
 */
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

function policies(): Array<[string, string]> {
  const netlify = read("netlify.toml").match(
    /Content-Security-Policy = "([^"]+)"/,
  )?.[1];
  const headers = read("public/_headers")
    .match(/Content-Security-Policy:\s*(\S.*)/)?.[1]
    ?.trim();
  const vercel = (
    JSON.parse(read("vercel.json")) as {
      headers: Array<{ headers: Array<{ key: string; value: string }> }>;
    }
  ).headers
    .flatMap((h) => h.headers)
    .find((h) => h.key === "Content-Security-Policy")?.value;
  if (!netlify || !headers || !vercel) throw new Error("missing CSP");
  return [
    ["netlify.toml", netlify],
    ["public/_headers", headers],
    ["vercel.json", vercel],
  ];
}

function directive(csp: string, name: string): string[] {
  for (const part of csp.split(";")) {
    const t = part.trim().split(/\s+/).filter(Boolean);
    if (t[0] === name) return t.slice(1);
  }
  return [];
}

describe.each(policies())("%s CSP allows external services", (_l, csp) => {
  it("lets the live FX feed connect", () => {
    expect(directive(csp, "connect-src")).toContain("https://open.er-api.com");
  });

  it("lets Google ad-quality and consent services load and report", () => {
    const connect = directive(csp, "connect-src");
    const script = directive(csp, "script-src");
    for (const origin of [
      "https://*.adtrafficquality.google",
      "https://fundingchoicesmessages.google.com",
      "https://*.googlesyndication.com",
    ]) {
      expect(connect).toContain(origin);
      expect(script).toContain(origin);
    }
    expect(connect).toContain("https://*.doubleclick.net");
  });
});
