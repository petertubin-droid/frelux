// =========================================================
// Ported function registry.
//
// Every entry here RUNS on the Worker. Anything not listed keeps proxying to
// Supabase through /api/fn/:name, so this file is the migration's on-switch and
// the honest inventory of what has actually moved.
//
// Adding a function:
//   1. create cloudflare/src/functions/<name>.ts exporting <name>Config
//   2. register it below
//   3. test it against a fake fetch and a fake env (see ported.test.ts)
//   4. only then remove the Supabase route if you intend to retire it - the
//      proxy fallback is what makes a bad wave a rollback, not an outage.
// =========================================================

import type { EdgeHandler } from "./runtime";
import { healthConfig } from "./health";
import { turnstileVerifyConfig } from "./turnstile-verify";
import {
  grantRewardedUnlockConfig,
  verifyRewardedAdConfig,
} from "./rewarded";
import { ec3EpdLookupConfig } from "./ec3-epd-lookup";
import { priceIndexApiConfig } from "./price-index-api";
import { verifyCopyGetConfig } from "./verify-copy-get";
import { clientIdentityConfig } from "./client-identity";
import { documentPrintPassConfig } from "./document-print-pass";
import { vitalsReportConfig } from "./vitals-report";
import { newsletterUnsubscribeConfig } from "./newsletter-unsubscribe";
import { verifyCopyPurgeConfig } from "./verify-copy-purge";
import { geotechReviewConfig } from "./geotech-review";
import { projectEvidenceLinkConfig } from "./project-evidence-link";
import { recordActivityConfig } from "./record-activity";
import { cleanupOldErrorsConfig } from "./cleanup-old-errors";

export interface PortedFunction {
  name: string;
  methods: readonly string[];
  requiredBindings: readonly string[];
  handler: EdgeHandler;
}

const ENTRIES: readonly PortedFunction[] = [
  healthConfig,
  turnstileVerifyConfig,
  verifyRewardedAdConfig,
  grantRewardedUnlockConfig,
  ec3EpdLookupConfig,
  priceIndexApiConfig,
  verifyCopyGetConfig,
  clientIdentityConfig,
  // seo-search-console stays proxied to Supabase while live Search Console
  // credentials and GSC_PROPERTY live on Supabase. Re-enable once mirrored.
  documentPrintPassConfig,
  // Wave three: intake, retention and review endpoints. Each is validation plus
  // one or two REST calls, with no work that could exceed the CPU budget.
  vitalsReportConfig,
  newsletterUnsubscribeConfig,
  verifyCopyPurgeConfig,
  geotechReviewConfig,
  projectEvidenceLinkConfig,
  recordActivityConfig,
  cleanupOldErrorsConfig,
];

/**
 * Functions that must NOT be ported, with the reason. Two kinds:
 *
 *  - AI: they call a model provider, which is the owner's exclusion.
 *  - CPU-heavy: the work per request does not fit the 10 ms CPU budget the
 *    Worker runs on (free tier), so moving them would turn a working function
 *    into a 1101 "exceeded CPU" error, or force a paid plan. The owner's rule is
 *    explicit: anything that would need Workers Paid stays on Supabase, so this
 *    list is the paid tier by another name and nothing here waits for an upgrade.
 *
 * A name here is a decision, not a to-do: removing it needs evidence (a CPU
 * measurement from `wrangler tail` on a real request), not optimism.
 */
export const SUPABASE_ONLY: ReadonlyMap<string, string> = new Map([
  // AI (owner exclusion)
  ...([
    "ai-admin-assistant",
    "ai-building-estimation",
    "ai-color-consult",
    "ai-color-preview",
    "ai-construction-extraction",
    "ai-copilot",
    "ai-envelope-detect",
    "ai-ingestion",
    "ai-learn-assistant",
    "ai-livechat",
    "ai-logo-generation",
    "ai-plan-extraction",
    "ai-project-assistant",
    "ai-studio",
    "ai-tv-console-extract",
    "ai-visual-finishing",
    "ad-from-url",
    "count-vision",
    "support-chat",
    "frelix-api",
  ].map((name) => [name, "AI: calls a model provider; stays on Supabase."] as const)),
  // Payment and KYC: money movement, provider webhooks, wallet top-ups and
  // identity checks stay on Supabase. The Worker proxies them, but routing them
  // through it would put a second hop in the payment path for no benefit, and
  // the owner's rule is explicit.
  ...([
    "award-credits",
    "ayet-rewarded-callback",
    "btcpay-checkout",
    "btcpay-verify",
    "btcpay-webhook",
    "create-ayet-rewarded-session",
    "escrow-checkout",
    "escrow-release",
    "escrow-webhook",
    "flutterwave-checkout",
    "flutterwave-verify",
    "flutterwave-webhook",
    "frelix-wallet-autotopup",
    "frelix-wallet-topup",
    "nowpayments-checkout",
    "nowpayments-verify",
    "nowpayments-webhook",
    "paystack-checkout",
    "paystack-verify",
    "paystack-webhook",
    "promotion-checkout",
    "promotion-verify",
    "redeem-reward",
    "rewarded-postback",
    "seed-rewards",
    "spend-ai-credits",
    "verify-ayet-rewarded-session",
  ].map((name) => [name, "PAYMENT: money movement, provider webhook or KYC; stays on Supabase."] as const)),
  // CPU-heavy: cannot fit 10 ms CPU
  ...([
    ["pdf-studio-export", "CPU-heavy: server-side PDF composition exceeds 10 ms CPU."],
    ["roof-view-imagery", "CPU-heavy: raster imagery work exceeds 10 ms CPU."],
    ["price-intel-scan", "CPU-heavy: multi-source scan loop exceeds 10 ms CPU."],
    ["broadcast-campaign", "CPU-heavy: batch fan-out exceeds 10 ms CPU."],
    ["price-digest", "CPU-heavy: digest aggregation exceeds 10 ms CPU."],
    ["iot-ingest", "CPU-heavy: burst ingest loop exceeds 10 ms CPU."],
    ["translate-content", "CPU-heavy: translation batching exceeds 10 ms CPU."],
    [
      "sitemap",
      // Measured, not assumed: 23 ms cpuTime on a real request through
      // wrangler tail (2026-12-04, 1726 URLs) against a 10 ms free-tier
      // budget. A Worker port exists but stays unregistered until the
      // assembly is cheap enough or the plan changes.
      "CPU-heavy: sitemap assembly measured 23 ms cpuTime, over the 10 ms budget.",
    ],
  ] as const),
]);

/**
 * Ported functions whose CPU has not been measured on a real request yet.
 *
 * The free tier allows 10 ms of CPU per request. These are believed to fit
 * because their heavy work is I/O (a fetch, a JSON body) rather than
 * computation, but belief is not a measurement. One `wrangler tail` sample per
 * name settles it: inside budget keeps the port, over budget moves the name
 * into SUPABASE_ONLY and the Worker proxies it again with no other change.
 */
export const AWAITING_CPU_MEASUREMENT: readonly string[] = [
  "ec3-epd-lookup",
  "price-index-api",
  "client-identity",
  "document-print-pass",
  // Wave three, not yet sampled through wrangler tail.
  "vitals-report",
  "newsletter-unsubscribe",
  "verify-copy-purge",
  "geotech-review",
  "project-evidence-link",
  "record-activity",
  "cleanup-old-errors",
];

export function needsCpuMeasurement(name: string): boolean {
  return AWAITING_CPU_MEASUREMENT.includes(name);
}

export function supabaseOnlyReason(name: string): string | undefined {
  return SUPABASE_ONLY.get(name);
}

export const PORTED_FUNCTIONS: ReadonlyMap<string, PortedFunction> = new Map(
  ENTRIES.map((entry) => [entry.name, entry]),
);

export function getPortedFunction(name: string): PortedFunction | undefined {
  return PORTED_FUNCTIONS.get(name);
}

/** Names served by the Worker today; used by /health and by the docs. */
export function portedFunctionNames(): string[] {
  return [...PORTED_FUNCTIONS.keys()].sort();
}
