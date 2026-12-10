// =========================================================
// Ported: vitals-report
//
// One Core Web Vitals measurement per call. The validation is the same as the
// Supabase function's, because the point of the endpoint is that a fuzzer cannot
// poison the averages: the metric, the rating and the plausible range are all
// checked before anything is written.
//
// One PostgREST insert, no computation, so it fits the free tier's CPU budget.
// =========================================================

import {
  clientKey,
  checkRateLimit,
  json,
  type EdgeEnv,
  type EdgeHandler,
} from "./runtime";
import { GENERAL_RATE_LIMIT, pgInsert, rest } from "./postgrest";
import type { PortedFunction } from "./registry";

const METRICS = new Set(["LCP", "CLS", "INP", "TTFB", "FCP"]);
const RATINGS = new Set(["good", "needs-improvement", "poor"]);
const DEVICES = new Set(["phone", "tablet", "desktop"]);

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  const limit = checkRateLimit(`vitals:${clientKey(request)}`, GENERAL_RATE_LIMIT);
  if (!limit.allowed) {
    return json({ error: "Too many requests" }, 429, {
      ...cors,
      "retry-after": String(limit.retryAfterSeconds),
    });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, cors);
  if (!rest(env)) return json({ error: "Not configured" }, 503, cors);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON" }, 400, cors);
  }

  const metric = String(body.metric ?? "");
  const rating = String(body.rating ?? "");
  const value = Number(body.value);
  const path = String(body.path ?? "").slice(0, 200);

  if (!METRICS.has(metric)) return json({ error: "Unknown metric" }, 400, cors);
  if (!RATINGS.has(rating)) return json({ error: "Unknown rating" }, 400, cors);
  if (!Number.isFinite(value) || value < 0) return json({ error: "Bad value" }, 400, cors);
  if (metric === "CLS" ? value > 10 : value > 600_000) {
    return json({ error: "Value out of range" }, 400, cors);
  }
  if (!path.startsWith("/")) return json({ error: "Bad path" }, 400, cors);

  const device = DEVICES.has(String(body.device)) ? String(body.device) : null;
  const connection = typeof body.connection === "string" ? body.connection.slice(0, 20) : null;
  const buildVersion =
    typeof body.buildVersion === "string" ? body.buildVersion.slice(0, 40) : null;

  const written = await pgInsert(env, "web_vitals", {
    metric,
    value,
    rating,
    path,
    device,
    connection,
    build_version: buildVersion,
  });
  if (!written) return json({ error: "Could not record measurement" }, 500, cors);

  return json({ ok: true }, 200, cors);
};

export const vitalsReportConfig: PortedFunction = {
  name: "vitals-report",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
