#!/usr/bin/env node
/**
 * Cloudflare WAF skip rule for the files ad and search crawlers must always reach:
 * /ads.txt, /app-ads.txt and /robots.txt.
 *
 * freluxtools.com sits behind Cloudflare's proxy in front of Netlify. A security
 * challenge served to a Google crawler on ads.txt is recorded by AdSense as a
 * missing file. This rule tells Cloudflare to skip its configurable security
 * checks for exactly these three paths (GET/HEAD only), and nothing else.
 *
 * What it skips: the rest of the zone's custom rules, the rate-limiting and
 * managed-rules phases, and the legacy products (security level, browser
 * integrity check, user-agent blocking, zone lockdown, hotlink protection,
 * rate limiting, legacy WAF). On a Free plan, Bot Fight Mode cannot be skipped
 * by any rule; turn it off in Security > Bots if it challenges these paths.
 *
 * The script is idempotent: it finds the rule by its ref and updates it, or adds
 * it as the first custom rule so no other custom rule runs before it.
 *
 * Usage:
 *   CLOUDFLARE_API_TOKEN=... node scripts/cloudflare/crawler-files-skip-rule.mjs [--zone freluxtools.com] [--dry-run]
 * Token permissions: Zone Read and Zone WAF Edit on the zone.
 */

export const RULE_REF = "frelux-skip-crawler-files";
export const CRAWLER_PATHS = ["/ads.txt", "/app-ads.txt", "/robots.txt"];
export const PHASE = "http_request_firewall_custom";

export function buildExpression(paths = CRAWLER_PATHS) {
  const set = paths.map((p) => JSON.stringify(p)).join(" ");
  return `(http.request.uri.path in {${set}} and http.request.method in {"GET" "HEAD"})`;
}

export function buildSkipRule(paths = CRAWLER_PATHS) {
  return {
    ref: RULE_REF,
    description: "Skip security checks for ads.txt, app-ads.txt and robots.txt (ad/search crawlers)",
    expression: buildExpression(paths),
    action: "skip",
    action_parameters: {
      ruleset: "current",
      phases: ["http_ratelimit", "http_request_firewall_managed"],
      products: ["zoneLockdown", "uaBlock", "bic", "hot", "securityLevel", "rateLimit", "waf"],
    },
    enabled: true,
  };
}

/**
 * Decide what to send, given the current custom-rules entrypoint (or null when
 * the zone has none yet). Pure, so it can be tested without Cloudflare.
 */
export function planChange(entrypoint, rule = buildSkipRule()) {
  if (!entrypoint) return { kind: "create-entrypoint", body: { rules: [rule] } };
  const rules = entrypoint.rules ?? [];
  const index = rules.findIndex((r) => r.ref === RULE_REF);
  if (index === -1) {
    return { kind: "add-rule", rulesetId: entrypoint.id, body: { ...rule, position: { index: 1 } } };
  }
  const current = rules[index];
  const same =
    current.expression === rule.expression &&
    current.action === rule.action &&
    current.enabled === rule.enabled &&
    JSON.stringify(current.action_parameters ?? {}) === JSON.stringify(rule.action_parameters);
  const position = index === 0 ? undefined : { index: 1 };
  if (same && !position) return { kind: "none" };
  return {
    kind: "update-rule",
    rulesetId: entrypoint.id,
    ruleId: current.id,
    body: position ? { ...rule, position } : rule,
  };
}

const API = "https://api.cloudflare.com/client/v4";

async function cf(token, method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function fail(message, response) {
  const detail = response?.json?.errors?.map((e) => `${e.code}: ${e.message}`).join("; ");
  console.error(`✗ ${message}${detail ? ` (${detail})` : ""}`);
  if (response?.status === 403) {
    console.error("  The token needs Zone Read and Zone WAF Edit for this zone.");
  }
  process.exit(1);
}

async function main(argv) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const zoneName = argv.includes("--zone") ? argv[argv.indexOf("--zone") + 1] : "freluxtools.com";
  const dryRun = argv.includes("--dry-run");
  if (!token) fail("CLOUDFLARE_API_TOKEN is not set");

  const zones = await cf(token, "GET", `/zones?name=${encodeURIComponent(zoneName)}`);
  if (!zones.json.success) fail("could not read zones", zones);
  const zone = zones.json.result?.[0];
  if (!zone) fail(`no zone named ${zoneName} is visible to this token`);

  const ep = await cf(token, "GET", `/zones/${zone.id}/rulesets/phases/${PHASE}/entrypoint`);
  if (ep.status !== 404 && !ep.json.success) fail("could not read custom rules", ep);
  const plan = planChange(ep.status === 404 ? null : ep.json.result);

  console.log(`zone ${zoneName}: ${plan.kind}`);
  if (plan.kind === "none") return;
  if (dryRun) {
    console.log(JSON.stringify(plan.body, null, 2));
    return;
  }

  let res;
  if (plan.kind === "create-entrypoint") {
    res = await cf(token, "PUT", `/zones/${zone.id}/rulesets/phases/${PHASE}/entrypoint`, plan.body);
  } else if (plan.kind === "add-rule") {
    res = await cf(token, "POST", `/zones/${zone.id}/rulesets/${plan.rulesetId}/rules`, plan.body);
  } else {
    res = await cf(token, "PATCH", `/zones/${zone.id}/rulesets/${plan.rulesetId}/rules/${plan.ruleId}`, plan.body);
  }
  if (!res.json.success) fail(`could not ${plan.kind}`, res);
  console.log(`✓ skip rule active for ${CRAWLER_PATHS.join(", ")}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2));
}
